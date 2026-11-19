import { and, eq } from "drizzle-orm";
import type { PublishingProvider, SocialConnection } from "@workspace/db";
import {
  db,
  renderedVideosTable,
  socialConnectionsTable,
  youtubePostHistoryTable,
} from "@workspace/db";
import type { VideoPublishInput } from "@workspace/api-zod";
import {
  decryptSocialToken,
  encryptSocialToken,
  expiryDate,
  metaGraphVersion,
  optionalStringField,
  ProviderRequestError,
  providerErrorMessage,
  requestJson,
  stringField,
} from "./socialOAuth";
import { openRenderedVideoObject } from "./renderedVideoStorage";

const MAX_PUBLISH_BYTES = 200 * 1024 * 1024;
const TIKTOK_CHUNK_BYTES = 64 * 1024 * 1024;
const TIKTOK_MIN_CHUNK_BYTES = 5 * 1024 * 1024;

type JsonRecord = Record<string, unknown>;
type CreatorOptions = {
  privacyLevelOptions: string[];
  maxVideoDurationSeconds: number | null;
};
type PublishResult = {
  provider: PublishingProvider;
  status: "processing" | "published";
  publishedId: string;
  url: string | null;
  message: string;
};

export async function getTikTokCreatorOptions(
  connection: SocialConnection,
): Promise<CreatorOptions> {
  const accessToken = await usableAccessToken(connection);
  const response = await requestJson(
    "https://open.tiktokapis.com/v2/post/publish/creator_info/query/",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({}),
    },
    "tiktok",
  );
  const data = response.data as JsonRecord | undefined;
  const options = data?.privacy_level_options;
  const privacyLevelOptions = Array.isArray(options)
    ? options.filter((value): value is string => typeof value === "string")
    : [];
  if (!privacyLevelOptions.length) {
    throw new ProviderRequestError("TikTok did not return any publishing privacy options. Reconnect and check the app's video.publish access.", 502);
  }
  const maxDuration = data?.max_video_post_duration_sec;
  return {
    privacyLevelOptions,
    maxVideoDurationSeconds:
      typeof maxDuration === "number" && Number.isFinite(maxDuration) ? maxDuration : null,
  };
}

export async function publishSavedVideo(
  connection: SocialConnection,
  video: typeof renderedVideosTable.$inferSelect,
  input: VideoPublishInput,
): Promise<PublishResult> {
  if (connection.provider !== input.provider) {
    throw new Error("Choose an account for the selected platform.");
  }
  const content = await loadVideo(video.objectPath, video.byteSize);
  const token = await usableAccessToken(connection);
  const shareText = [input.caption.trim(), input.hashtags.join(" ")].filter(Boolean).join("\n\n");

  if (connection.provider === "youtube") {
    const result = await publishToYouTube(token, input, content);
    if (result.status !== "published") {
      throw new Error("YouTube has not finished publishing the video.");
    }
    if (!result.url) {
      throw new Error("YouTube accepted the upload but did not return a video link.");
    }
    await db.insert(youtubePostHistoryTable).values({
      userId: connection.userId,
      videoId: video.id,
      channelId: connection.providerAccountId,
      channelName: connection.accountName,
      videoUrl: result.url,
      publishStatus: "published",
      privacyStatus: input.privacyStatus ?? "private",
    });
    return result;
  }
  if (connection.provider === "tiktok") {
    return publishToTikTok(token, connection, input, content, shareText, video.durationSeconds);
  }
  return publishToFacebook(token, connection, input, content, shareText);
}

export async function getTikTokPublishStatus(
  connection: SocialConnection,
  publishId: string,
): Promise<{
  provider: "tiktok";
  status: "processing" | "published" | "failed";
  publishedId: string | null;
  url: string | null;
  message: string | null;
}> {
  const accessToken = await usableAccessToken(connection);
  const response = await requestJson(
    "https://open.tiktokapis.com/v2/post/publish/status/fetch/",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({ publish_id: publishId }),
    },
    "tiktok",
  );
  const data = response.data as JsonRecord | undefined;
  const rawStatus = typeof data?.status === "string" ? data.status : "";
  const ids = data?.publicaly_available_post_id ?? data?.publicly_available_post_id;
  const publishedId = Array.isArray(ids) && typeof ids[0] === "string" ? ids[0] : null;
  if (rawStatus === "PUBLISH_COMPLETE") {
    return {
      provider: "tiktok",
      status: "published",
      publishedId,
      url: publishedId ? tiktokVideoUrl(connection.profileUrl, publishedId) : null,
      message: "TikTok published your video.",
    };
  }
  if (rawStatus === "FAILED") {
    const reason = optionalStringField(data ?? {}, "fail_reason");
    return {
      provider: "tiktok",
      status: "failed",
      publishedId: null,
      url: null,
      message: reason ? `TikTok could not publish the video: ${reason.slice(0, 240)}` : "TikTok could not publish the video. Check its video requirements and try again.",
    };
  }
  return {
    provider: "tiktok",
    status: "processing",
    publishedId: null,
    url: null,
    message: "TikTok is still processing the upload.",
  };
}

async function usableAccessToken(connection: SocialConnection): Promise<string> {
  const accessToken = decryptSocialToken(connection.accessTokenCiphertext);
  if (
    connection.provider === "facebook" ||
    !connection.accessTokenExpiresAt ||
    connection.accessTokenExpiresAt.getTime() > Date.now() + 60_000
  ) {
    return accessToken;
  }
  if (!connection.refreshTokenCiphertext) {
    throw new Error("This provider authorization expired. Reconnect the account and try again.");
  }

  const refreshToken = decryptSocialToken(connection.refreshTokenCiphertext);
  const body = connection.provider === "youtube"
    ? new URLSearchParams({
        client_id: process.env.GOOGLE_CLIENT_ID ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        refresh_token: refreshToken,
        grant_type: "refresh_token",
      })
    : new URLSearchParams({
        client_key: process.env.TIKTOK_CLIENT_KEY ?? "",
        client_secret: process.env.TIKTOK_CLIENT_SECRET ?? "",
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      });
  const refreshed = await requestJson(
    connection.provider === "youtube"
      ? "https://oauth2.googleapis.com/token"
      : "https://open.tiktokapis.com/v2/oauth/token/",
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body,
    },
    connection.provider,
  );
  const nextAccessToken = stringField(refreshed, "access_token");
  const nextRefreshToken = optionalStringField(refreshed, "refresh_token") ?? refreshToken;
  await db
    .update(socialConnectionsTable)
    .set({
      accessTokenCiphertext: encryptSocialToken(nextAccessToken),
      refreshTokenCiphertext: encryptSocialToken(nextRefreshToken),
      accessTokenExpiresAt: expiryDate(refreshed),
      updatedAt: new Date(),
    })
    .where(eq(socialConnectionsTable.id, connection.id));
  return nextAccessToken;
}

async function publishToYouTube(
  accessToken: string,
  input: VideoPublishInput,
  video: Buffer,
): Promise<PublishResult> {
  const description = [input.caption.trim(), input.hashtags.join(" ")].filter(Boolean).join("\n\n").slice(0, 5000);
  const metadata = {
    snippet: {
      title: input.title.trim().slice(0, 100),
      description,
      tags: input.hashtags.map((tag) => tag.replace(/^#+/, "")).filter(Boolean).slice(0, 30),
      categoryId: "22",
    },
    status: { privacyStatus: input.privacyStatus ?? "private" },
  };
  const initResponse = await fetch(
    "https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
        "X-Upload-Content-Length": String(video.byteLength),
        "X-Upload-Content-Type": "video/mp4",
      },
      body: JSON.stringify(metadata),
      signal: AbortSignal.timeout(45_000),
    },
  );
  if (!initResponse.ok) {
    throw await providerResponseError(initResponse, "youtube");
  }
  const uploadUrl = initResponse.headers.get("location");
  if (!uploadUrl || !safeProviderUploadUrl(uploadUrl, "googleapis.com")) {
    throw new ProviderRequestError("YouTube did not provide a valid resumable upload URL.", 502);
  }
  const uploadResponse = await fetch(uploadUrl, {
    method: "PUT",
    headers: { "Content-Type": "video/mp4", "Content-Length": String(video.byteLength) },
    body: video as unknown as BodyInit,
    signal: AbortSignal.timeout(10 * 60_000),
  });
  if (!uploadResponse.ok) throw await providerResponseError(uploadResponse, "youtube");
  const uploaded = await uploadResponse.json().catch(() => ({})) as JsonRecord;
  const videoId = typeof uploaded.id === "string" ? uploaded.id : "";
  if (!videoId) {
    throw new ProviderRequestError("YouTube accepted the upload but returned no video ID.", 502);
  }
  return {
    provider: "youtube",
    status: "published",
    publishedId: videoId,
    url: `https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`,
    message: "YouTube accepted your video. Its visibility follows the selection above.",
  };
}

async function publishToTikTok(
  accessToken: string,
  connection: SocialConnection,
  input: VideoPublishInput,
  video: Buffer,
  caption: string,
  durationSeconds: number,
): Promise<PublishResult> {
  const creatorOptions = await getTikTokCreatorOptions(connection);
  const privacyLevel = input.privacyLevel ?? "SELF_ONLY";
  if (!creatorOptions.privacyLevelOptions.includes(privacyLevel)) {
    throw new ProviderRequestError("The selected TikTok privacy setting is no longer available. Refresh the options and try again.", 400);
  }
  if (
    creatorOptions.maxVideoDurationSeconds &&
    durationSeconds > creatorOptions.maxVideoDurationSeconds
  ) {
    throw new ProviderRequestError("This video is longer than TikTok allows for this account.", 400);
  }

  const chunkSize = video.byteLength < TIKTOK_MIN_CHUNK_BYTES
    ? video.byteLength
    : Math.min(TIKTOK_CHUNK_BYTES, Math.max(TIKTOK_MIN_CHUNK_BYTES, Math.ceil(video.byteLength / 100)));
  const totalChunkCount = Math.max(1, Math.floor(video.byteLength / chunkSize));
  const init = await requestJson(
    "https://open.tiktokapis.com/v2/post/publish/video/init/",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json; charset=UTF-8",
      },
      body: JSON.stringify({
        post_info: {
          title: caption.slice(0, 2200),
          privacy_level: privacyLevel,
          disable_comment: input.disableComments ?? false,
          disable_duet: input.disableDuet ?? false,
          disable_stitch: input.disableStitch ?? false,
          is_aigc: true,
        },
        source_info: {
          source: "FILE_UPLOAD",
          video_size: video.byteLength,
          chunk_size: chunkSize,
          total_chunk_count: totalChunkCount,
        },
      }),
    },
    "tiktok",
  );
  const data = init.data as JsonRecord | undefined;
  const publishId = data ? stringField(data, "publish_id") : "";
  const uploadUrl = data ? stringField(data, "upload_url") : "";
  if (!safeProviderUploadUrl(uploadUrl, "tiktok.com")) {
    throw new ProviderRequestError("TikTok returned an invalid video upload URL.", 502);
  }
  for (let index = 0; index < totalChunkCount; index += 1) {
    const offset = index * chunkSize;
    const endExclusive = index === totalChunkCount - 1
      ? video.byteLength
      : offset + chunkSize;
    const chunk = video.subarray(offset, endExclusive);
    let response: Response;
    try {
      response = await fetch(uploadUrl, {
        method: "PUT",
        headers: {
          "Content-Type": "video/mp4",
          "Content-Range": `bytes ${offset}-${endExclusive - 1}/${video.byteLength}`,
          "Content-Length": String(chunk.byteLength),
        },
        body: chunk as unknown as BodyInit,
        signal: AbortSignal.timeout(10 * 60_000),
      });
    } catch {
      throw new ProviderRequestError("TikTok upload was interrupted. Try publishing the video again.", 502);
    }
    if (!response.ok) throw await providerResponseError(response, "tiktok");
  }
  return {
    provider: "tiktok",
    status: "processing",
    publishedId: publishId,
    url: null,
    message: "TikTok received your video and is processing it. The app will check the posting status.",
  };
}

async function publishToFacebook(
  pageAccessToken: string,
  connection: SocialConnection,
  input: VideoPublishInput,
  video: Buffer,
  description: string,
): Promise<PublishResult> {
  if (!connection.providerUserTokenCiphertext) {
    throw new Error("Facebook upload authorization is missing. Disconnect the Page and connect it again.");
  }
  const userToken = decryptSocialToken(connection.providerUserTokenCiphertext);
  const graphBase = `https://graph.facebook.com/${metaGraphVersion()}`;
  const startUrl = new URL(`${graphBase}/${encodeURIComponent(process.env.META_APP_ID!)}/uploads`);
  startUrl.searchParams.set("file_name", "stickman-director.mp4");
  startUrl.searchParams.set("file_length", String(video.byteLength));
  startUrl.searchParams.set("file_type", "video/mp4");
  startUrl.searchParams.set("access_token", userToken);
  const session = await requestJson(startUrl.toString(), { method: "POST" }, "facebook");
  const uploadSession = stringField(session, "id");
  if (!uploadSession.startsWith("upload:")) {
    throw new ProviderRequestError("Facebook returned an invalid video upload session.", 502);
  }
  let fileResponse: Response;
  try {
    fileResponse = await fetch(`${graphBase}/${encodeURIComponent(uploadSession)}`, {
      method: "POST",
      headers: {
        Authorization: `OAuth ${userToken}`,
        file_offset: "0",
        "Content-Type": "application/octet-stream",
        "Content-Length": String(video.byteLength),
      },
      body: video as unknown as BodyInit,
      signal: AbortSignal.timeout(10 * 60_000),
    });
  } catch {
    throw new ProviderRequestError("Facebook video upload was interrupted. Try publishing the video again.", 502);
  }
  if (!fileResponse.ok) throw await providerResponseError(fileResponse, "facebook");
  const uploadReceipt = await fileResponse.json().catch(() => ({})) as JsonRecord;
  const fileHandle = typeof uploadReceipt.h === "string" ? uploadReceipt.h : "";
  if (!fileHandle) {
    throw new ProviderRequestError("Facebook did not return a video upload handle.", 502);
  }
  const publishBody = new URLSearchParams({
    access_token: pageAccessToken,
    title: input.title.trim().slice(0, 100),
    description: description.slice(0, 5000),
    fbuploader_video_file_chunk: fileHandle,
  });
  const published = await requestJson(
    `${graphBase}/${encodeURIComponent(connection.providerAccountId)}/videos`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: publishBody,
    },
    "facebook",
  );
  const videoId = stringField(published, "id");
  return {
    provider: "facebook",
    status: "published",
    publishedId: videoId,
    url: null,
    message: "Facebook accepted the video for the selected Page.",
  };
}

async function loadVideo(objectPath: string, byteSize: number): Promise<Buffer> {
  if (byteSize <= 0 || byteSize > MAX_PUBLISH_BYTES) {
    throw new Error("This MP4 is larger than the 200 MB direct-publishing limit. Download it and upload it on the platform instead.");
  }
  const response = await openRenderedVideoObject(objectPath);
  if (!response.ok || !response.body) {
    throw new Error("The saved MP4 could not be read from private storage.");
  }
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.byteLength !== byteSize) {
    throw new Error("The saved MP4 was incomplete. Try downloading it again before publishing.");
  }
  return bytes;
}

async function providerResponseError(
  response: Response,
  provider: PublishingProvider,
): Promise<ProviderRequestError> {
  const payload = await response.json().catch(() => ({}));
  return new ProviderRequestError(
    providerErrorMessage(payload, response.status, provider),
    response.status,
  );
}

function safeProviderUploadUrl(value: string, allowedDomain: string): boolean {
  try {
    const url = new URL(value);
    const allowedDomains = allowedDomain === "tiktok.com"
      ? ["tiktok.com", "tiktokapis.com", "tiktokv.com"]
      : [allowedDomain];
    return url.protocol === "https:" && allowedDomains.some(
      (domain) => url.hostname === domain || url.hostname.endsWith(`.${domain}`),
    );
  } catch {
    return false;
  }
}

function tiktokVideoUrl(profileUrl: string | null, videoId: string): string | null {
  if (!profileUrl) return null;
  const handle = profileUrl.match(/\/@([^/?#]+)/)?.[1];
  return handle
    ? `https://www.tiktok.com/@${handle}/video/${encodeURIComponent(videoId)}`
    : null;
}

