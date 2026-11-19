import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import type { PublishingProvider } from "@workspace/db";

const oauthScopes: Record<PublishingProvider, string[]> = {
  youtube: [
    "https://www.googleapis.com/auth/youtube.upload",
    "https://www.googleapis.com/auth/youtube.readonly",
  ],
  tiktok: ["user.info.basic", "video.publish"],
  facebook: ["pages_show_list", "pages_read_engagement", "pages_manage_posts"],
};

export type SocialAccountTokens = {
  providerAccountId: string;
  accountName: string;
  profileUrl: string | null;
  accessToken: string;
  refreshToken: string | null;
  providerUserToken: string | null;
  accessTokenExpiresAt: Date | null;
  scopes: string[];
};

type JsonRecord = Record<string, unknown>;

export class ProviderRequestError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ProviderRequestError";
    this.status = status;
  }
}

export function isPublishingProvider(value: unknown): value is PublishingProvider {
  return value === "youtube" || value === "tiktok" || value === "facebook";
}

export function oauthCredentialNames(provider: PublishingProvider): string[] {
  if (provider === "youtube") return ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"];
  if (provider === "tiktok") return ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"];
  return ["META_APP_ID", "META_APP_SECRET"];
}

export function socialProviderConfigured(provider: PublishingProvider): boolean {
  return (
    oauthCredentialNames(provider).every((name) => Boolean(process.env[name])) &&
    Boolean(getSocialAppOrigin()) &&
    Boolean(process.env.SOCIAL_TOKEN_ENCRYPTION_KEY && process.env.SOCIAL_TOKEN_ENCRYPTION_KEY.length >= 32)
  );
}

export function socialProviderSetupNote(provider: PublishingProvider): string {
  const missingSecrets = [
    ...oauthCredentialNames(provider).filter((name) => !process.env[name]),
    ...(!process.env.SOCIAL_TOKEN_ENCRYPTION_KEY || process.env.SOCIAL_TOKEN_ENCRYPTION_KEY.length < 32
      ? ["SOCIAL_TOKEN_ENCRYPTION_KEY (at least 32 characters)"]
      : []),
  ];
  const missingAppUrl = !getSocialAppOrigin();
  const callback = getSocialAppOrigin()
    ? getSocialRedirectUri(provider)
    : `https://<your-app-domain>/api/social/oauth/${provider}/callback`;
  if (missingSecrets.length || missingAppUrl) {
    const secretSetup = missingSecrets.length
      ? `Add these workspace Secrets: ${missingSecrets.join(", ")}. `
      : "";
    const appUrlSetup = missingAppUrl
      ? "Set SOCIAL_OAUTH_BASE_URL to the app's public HTTPS origin. "
      : "";
    return `${secretSetup}${appUrlSetup}Register this exact OAuth callback: ${callback}. ${providerRequirements(provider)}`;
  }
  return providerRequirements(provider);
}

function providerRequirements(provider: PublishingProvider): string {
  if (provider === "youtube") {
    return "Enable YouTube Data API v3 and approve the OAuth consent screen for the youtube.upload and youtube.readonly scopes.";
  }
  if (provider === "tiktok") {
    return "Add the Content Posting API and user.info.basic and video.publish scopes to your TikTok developer app. TikTok review may be required for public posts.";
  }
  return "Enable Facebook Login and request pages_show_list, pages_read_engagement, and pages_manage_posts permissions. Meta app review may be required.";
}

export function getSocialRedirectUri(provider: PublishingProvider): string {
  const origin = getSocialAppOrigin();
  if (!origin) throw new Error("Social OAuth app URL is not configured.");
  return `${origin}/api/social/oauth/${provider}/callback`;
}

function getSocialAppOrigin(): string | null {
  const value = process.env.SOCIAL_OAUTH_BASE_URL?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" && url.hostname !== "localhost") return null;
    return url.origin;
  } catch {
    return null;
  }
}

export function socialSettingsUrl(result: "connected" | "error", message?: string): string {
  const origin = getSocialAppOrigin();
  const base = origin ?? "";
  const query = new URLSearchParams({ social: result });
  if (message) query.set("message", message.slice(0, 180));
  return `${base}/settings?${query.toString()}`;
}

export function hashOAuthState(state: string): string {
  return createHash("sha256").update(state).digest("hex");
}

export function createOAuthState(): string {
  return randomBytes(32).toString("base64url");
}

export function encryptSocialToken(token: string): string {
  const key = encryptionKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(token, "utf8"), cipher.final()]);
  return `${iv.toString("base64url")}.${cipher.getAuthTag().toString("base64url")}.${encrypted.toString("base64url")}`;
}

export function decryptSocialToken(value: string): string {
  const [rawIv, rawTag, rawCiphertext] = value.split(".");
  if (!rawIv || !rawTag || !rawCiphertext) {
    throw new Error("Stored social authorization is invalid. Reconnect the account.");
  }
  try {
    const decipher = createDecipheriv(
      "aes-256-gcm",
      encryptionKey(),
      Buffer.from(rawIv, "base64url"),
    );
    decipher.setAuthTag(Buffer.from(rawTag, "base64url"));
    return Buffer.concat([
      decipher.update(Buffer.from(rawCiphertext, "base64url")),
      decipher.final(),
    ]).toString("utf8");
  } catch {
    throw new Error("Stored social authorization could not be decrypted. Reconnect the account.");
  }
}

function encryptionKey(): Buffer {
  const secret = process.env.SOCIAL_TOKEN_ENCRYPTION_KEY;
  if (!secret || secret.length < 32) {
    throw new Error("SOCIAL_TOKEN_ENCRYPTION_KEY must be set to a long, random secret.");
  }
  return createHash("sha256").update("stickman-social-token-v1\0").update(secret).digest();
}

export function buildProviderAuthorizationUrl(
  provider: PublishingProvider,
  state: string,
): string {
  const redirectUri = getSocialRedirectUri(provider);
  const params = new URLSearchParams({
    response_type: "code",
    redirect_uri: redirectUri,
    state,
  });
  if (provider === "youtube") {
    params.set("client_id", process.env.GOOGLE_CLIENT_ID!);
    params.set("scope", oauthScopes.youtube.join(" "));
    params.set("access_type", "offline");
    params.set("include_granted_scopes", "true");
    params.set("prompt", "select_account consent");
    return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
  }
  if (provider === "tiktok") {
    params.set("client_key", process.env.TIKTOK_CLIENT_KEY!);
    params.set("scope", oauthScopes.tiktok.join(","));
    return `https://www.tiktok.com/v2/auth/authorize/?${params}`;
  }

  params.set("client_id", process.env.META_APP_ID!);
  params.set("scope", oauthScopes.facebook.join(","));
  return `https://www.facebook.com/${metaGraphVersion()}/dialog/oauth?${params}`;
}

export async function exchangeProviderAuthorizationCode(
  provider: PublishingProvider,
  code: string,
): Promise<SocialAccountTokens[]> {
  const redirectUri = getSocialRedirectUri(provider);
  if (provider === "youtube") return exchangeGoogleCode(code, redirectUri);
  if (provider === "tiktok") return exchangeTikTokCode(code, redirectUri);
  return exchangeFacebookCode(code, redirectUri);
}

export async function revokeProviderAuthorization(
  provider: PublishingProvider,
  accessTokenCiphertext: string,
  refreshTokenCiphertext: string | null,
  providerUserTokenCiphertext: string | null,
): Promise<void> {
  const token = provider === "facebook" && providerUserTokenCiphertext
    ? decryptSocialToken(providerUserTokenCiphertext)
    : provider === "youtube" && refreshTokenCiphertext
      ? decryptSocialToken(refreshTokenCiphertext)
      : decryptSocialToken(accessTokenCiphertext);
  if (provider === "youtube") {
    const response = await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!response.ok) throw new Error("Google could not revoke the authorization.");
    return;
  }
  if (provider === "tiktok") {
    await requestJson(
      "https://open.tiktokapis.com/v2/oauth/revoke/",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          client_key: process.env.TIKTOK_CLIENT_KEY ?? "",
          token,
        }),
      },
      "tiktok",
    );
    return;
  }
  if (!providerUserTokenCiphertext) {
    throw new Error("Facebook authorization token is unavailable.");
  }
  const url = new URL(`https://graph.facebook.com/${metaGraphVersion()}/me/permissions`);
  url.searchParams.set("access_token", token);
  await requestJson(url.toString(), { method: "DELETE" }, "facebook");
}

async function exchangeGoogleCode(code: string, redirectUri: string): Promise<SocialAccountTokens[]> {
  const body = await requestJson("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  }, "youtube");
  const accessToken = stringField(body, "access_token");
  const refreshToken = optionalStringField(body, "refresh_token");
  const scopes = stringField(body, "scope").split(/\s+/).filter(Boolean);
  if (!scopes.includes(oauthScopes.youtube[0]!)) {
    throw new Error("YouTube did not grant the video upload permission. Check the OAuth consent screen and reconnect.");
  }
  if (!scopes.includes(oauthScopes.youtube[1]!)) {
    throw new Error("YouTube did not grant channel identity access. Approve youtube.readonly and reconnect.");
  }
  const channelResponse = await requestJson(
    "https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true",
    { headers: { Authorization: `Bearer ${accessToken}` } },
    "youtube",
  );
  const channels = Array.isArray(channelResponse.items) ? channelResponse.items : [];
  const channel = channels[0] as JsonRecord | undefined;
  const snippet = channel?.snippet as JsonRecord | undefined;
  const channelId = channel ? stringField(channel, "id") : "";
  const accountName = snippet ? stringField(snippet, "title") : "";
  if (!channelId || !accountName) {
    throw new Error("Google authorization succeeded, but no YouTube channel was found for this account.");
  }
  return [{
    providerAccountId: channelId,
    accountName,
    profileUrl: `https://www.youtube.com/channel/${channelId}`,
    accessToken,
    refreshToken,
    providerUserToken: null,
    accessTokenExpiresAt: expiryDate(body),
    scopes,
  }];
}

async function exchangeTikTokCode(code: string, redirectUri: string): Promise<SocialAccountTokens[]> {
  const body = await requestJson("https://open.tiktokapis.com/v2/oauth/token/", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_key: process.env.TIKTOK_CLIENT_KEY!,
      client_secret: process.env.TIKTOK_CLIENT_SECRET!,
      code,
      grant_type: "authorization_code",
      redirect_uri: redirectUri,
    }),
  }, "tiktok");
  const accessToken = stringField(body, "access_token");
  const openId = stringField(body, "open_id");
  const refreshToken = optionalStringField(body, "refresh_token");
  const scopes = stringField(body, "scope").split(",").map((scope) => scope.trim()).filter(Boolean);
  if (!scopes.includes("video.publish") || !scopes.includes("user.info.basic")) {
    throw new Error("TikTok did not grant user.info.basic and video.publish. Check your developer app scopes and reconnect.");
  }
  const profile = await requestJson(
    "https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name",
    { headers: { Authorization: `Bearer ${accessToken}` } },
    "tiktok",
  );
  const user = profile.data as JsonRecord | undefined;
  const accountName = user ? optionalStringField(user, "display_name") ?? "" : "";
  if (!openId || !accountName) {
    throw new Error("TikTok authorization succeeded, but the account profile could not be read.");
  }
  return [{
    providerAccountId: openId,
    accountName,
    profileUrl: null,
    accessToken,
    refreshToken,
    providerUserToken: null,
    accessTokenExpiresAt: expiryDate(body),
    scopes,
  }];
}

async function exchangeFacebookCode(code: string, redirectUri: string): Promise<SocialAccountTokens[]> {
  const shortLived = await requestJson(
    `https://graph.facebook.com/${metaGraphVersion()}/oauth/access_token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.META_APP_ID!,
        client_secret: process.env.META_APP_SECRET!,
        redirect_uri: redirectUri,
      }),
    },
    "facebook",
  );
  const userToken = stringField(shortLived, "access_token");
  const longLived = await requestJson(
    `https://graph.facebook.com/${metaGraphVersion()}/oauth/access_token`,
    {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "fb_exchange_token",
        client_id: process.env.META_APP_ID!,
        client_secret: process.env.META_APP_SECRET!,
        fb_exchange_token: userToken,
      }),
    },
    "facebook",
  );
  const longLivedToken = optionalStringField(longLived, "access_token") ?? userToken;
  const permissionUrl = new URL(`https://graph.facebook.com/${metaGraphVersion()}/me/permissions`);
  permissionUrl.searchParams.set("access_token", longLivedToken);
  const permissionResponse = await requestJson(permissionUrl.toString(), {}, "facebook");
  const permissionRows = Array.isArray(permissionResponse.data)
    ? permissionResponse.data as JsonRecord[]
    : [];
  const granted = new Set(
    permissionRows
      .filter((permission) => permission.status === "granted")
      .map((permission) => permission.permission)
      .filter((permission): permission is string => typeof permission === "string"),
  );
  const missingPermissions = oauthScopes.facebook.filter((scope) => !granted.has(scope));
  if (missingPermissions.length) {
    throw new Error(`Facebook permissions were not granted: ${missingPermissions.join(", ")}. Approve them and reconnect.`);
  }
  const pagesUrl = new URL(`https://graph.facebook.com/${metaGraphVersion()}/me/accounts`);
  pagesUrl.searchParams.set("fields", "id,name,access_token,link,tasks");
  pagesUrl.searchParams.set("access_token", longLivedToken);
  const pagesResponse = await requestJson(pagesUrl.toString(), {}, "facebook");
  const pages = Array.isArray(pagesResponse.data) ? pagesResponse.data as JsonRecord[] : [];
  const authorizedPages = pages.filter((page) => {
    const tasks = page.tasks;
    return !Array.isArray(tasks) || tasks.includes("CREATE_CONTENT");
  });
  if (!authorizedPages.length) {
    throw new Error("No Facebook Page with content-publishing access was found. Grant the requested Page permissions and try again.");
  }
  const scopes = oauthScopes.facebook;
  return authorizedPages.map((page) => {
    const id = stringField(page, "id");
    const token = stringField(page, "access_token");
    const name = stringField(page, "name");
    const link = optionalStringField(page, "link");
    return {
      providerAccountId: id,
      accountName: name,
      profileUrl: link && safeHttpsUrl(link) ? link : null,
      accessToken: token,
      refreshToken: null,
      providerUserToken: longLivedToken,
      accessTokenExpiresAt: null,
      scopes,
    };
  });
}

export async function requestJson(
  url: string,
  init: RequestInit,
  provider: PublishingProvider,
): Promise<JsonRecord> {
  let response: Response;
  try {
    response = await fetch(url, { ...init, signal: AbortSignal.timeout(45_000) });
  } catch {
    throw new ProviderRequestError(`${providerLabel(provider)} could not be reached. Check the network and retry.`, 502);
  }
  const payload: unknown = await response.json().catch(() => ({}));
  if (!response.ok) {
    const message = providerErrorMessage(payload, response.status, provider);
    throw new ProviderRequestError(message, response.status);
  }
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new ProviderRequestError(`${providerLabel(provider)} returned an invalid response.`, 502);
  }
  const record = payload as JsonRecord;
  const errorRecord = record.error && typeof record.error === "object"
    ? record.error as JsonRecord
    : null;
  if (
    record.error &&
    (!errorRecord || (errorRecord.code !== "ok" && errorRecord.message !== ""))
  ) {
    throw new ProviderRequestError(providerErrorMessage(record, response.status, provider), response.status || 502);
  }
  return record;
}

export function providerErrorMessage(
  payload: unknown,
  status: number,
  provider: PublishingProvider,
): string {
  const label = providerLabel(provider);
  if (status === 401 || status === 403) {
    return `${label} rejected this request. Reconnect the account and check that the required publishing permission is approved.`;
  }
  const root = payload && typeof payload === "object" ? payload as JsonRecord : {};
  const nested = root.error && typeof root.error === "object" ? root.error as JsonRecord : {};
  const detail = [
    typeof nested.message === "string" ? nested.message : null,
    typeof root.message === "string" ? root.message : null,
    typeof root.error_description === "string" ? root.error_description : null,
  ].find(Boolean);
  const clean = detail?.replace(/access_token|client_secret|refresh_token/gi, "credential").slice(0, 280);
  return clean ? `${label}: ${clean}` : `${label} rejected the request (HTTP ${status}).`;
}

export function metaGraphVersion(): string {
  const version = process.env.META_GRAPH_VERSION?.trim() || "v27.0";
  if (!/^v\d+\.\d+$/.test(version)) {
    throw new Error("META_GRAPH_VERSION must use a version like v27.0.");
  }
  return version;
}

export function stringField(record: JsonRecord, name: string): string {
  const value = record[name];
  if (typeof value !== "string" || !value) {
    throw new Error("The provider returned an incomplete authorization response.");
  }
  return value;
}

export function optionalStringField(record: JsonRecord, name: string): string | null {
  const value = record[name];
  return typeof value === "string" && value ? value : null;
}

export function expiryDate(record: JsonRecord): Date | null {
  const expiresIn = record.expires_in;
  return typeof expiresIn === "number" && expiresIn > 0
    ? new Date(Date.now() + expiresIn * 1000)
    : null;
}

export function safeHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function providerLabel(provider: PublishingProvider): string {
  return provider === "youtube" ? "YouTube" : provider === "tiktok" ? "TikTok" : "Facebook";
}
