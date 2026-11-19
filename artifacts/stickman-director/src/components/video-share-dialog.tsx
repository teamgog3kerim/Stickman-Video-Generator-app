import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Copy, Download, ExternalLink, Facebook, Film, Instagram, LoaderCircle, Sparkles, Youtube } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  getGetSocialCreatorOptionsQueryKey,
  getGetSocialPublishStatusQueryKey,
  getListDownloadedVideosQueryKey,
  getListSocialConnectionsQueryKey,
  getListSocialProvidersQueryKey,
  useGenerateVideoShareCopy,
  useGetSocialCreatorOptions,
  useGetSocialPublishStatus,
  useListSocialConnections,
  useListSocialProviders,
  usePublishDownloadedVideo,
} from "@workspace/api-client-react";
import type {
  DownloadedVideo,
  SocialConnection,
  SocialProviderStatus,
  SocialSharePlatformCopy,
} from "@workspace/api-client-react";
import { translateActive } from "@/lib/i18n";
import "./video-share.css";

type Platform = SocialSharePlatformCopy["platform"];

const platforms: { id: Platform; label: string; uploadUrl: string; icon: typeof Youtube }[] = [
  { id: "youtube", label: "YouTube", uploadUrl: "https://studio.youtube.com/", icon: Youtube },
  { id: "instagram", label: "Instagram Reels", uploadUrl: "https://www.instagram.com/", icon: Instagram },
  { id: "tiktok", label: "TikTok", uploadUrl: "https://www.tiktok.com/upload", icon: Film },
  { id: "facebook", label: "Facebook", uploadUrl: "https://www.facebook.com/", icon: Facebook },
];

function makeShareText(copy: SocialSharePlatformCopy, title: string, caption: string, hashtags: string[]) {
  return [
    copy.platform === "youtube" || copy.platform === "facebook" ? title.trim() : "",
    caption.trim(),
    hashtags.join(" "),
  ].filter(Boolean).join("\n\n");
}

function errorMessage(error: unknown) {
  if (error && typeof error === "object" && "data" in error) {
    const payload = (error as { data?: { error?: unknown } }).data;
    if (typeof payload?.error === "string") return payload.error;
  }
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
}

async function copyToClipboard(text: string) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return;
  }
  const input = document.createElement("textarea");
  input.value = text;
  input.setAttribute("readonly", "");
  input.style.position = "fixed";
  input.style.opacity = "0";
  document.body.appendChild(input);
  input.select();
  const copied = document.execCommand("copy");
  input.remove();
  if (!copied) throw new Error("Clipboard access is unavailable.");
}

export function VideoShareDialog({
  video,
  onClose,
  notify,
}: {
  video: DownloadedVideo | null;
  onClose: () => void;
  notify: (message: string) => void;
}) {
  const generate = useGenerateVideoShareCopy();
  const queryClient = useQueryClient();
  const connectionsQuery = useListSocialConnections({
    query: {
      queryKey: getListSocialConnectionsQueryKey(),
      enabled: Boolean(video),
    },
  });
  const providersQuery = useListSocialProviders({
    query: {
      queryKey: getListSocialProvidersQueryKey(),
      enabled: Boolean(video),
    },
  });
  const publish = usePublishDownloadedVideo();
  const t = translateActive;
  const [platform, setPlatform] = useState<Platform>("youtube");
  const [generatedFor, setGeneratedFor] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [connectionId, setConnectionId] = useState("");
  const [privacyStatus, setPrivacyStatus] = useState<"private" | "unlisted" | "public">("private");
  const [privacyLevel, setPrivacyLevel] = useState("");
  const [disableComments, setDisableComments] = useState(false);
  const [disableDuet, setDisableDuet] = useState(false);
  const [disableStitch, setDisableStitch] = useState(false);
  const [publishError, setPublishError] = useState("");
  const [publishResult, setPublishResult] = useState<{
    provider: Platform;
    connectionId: string;
    publishId: string;
    url: string | null;
    message: string;
  } | null>(null);
  const autoStartedFor = useRef<string | null>(null);
  const lastStatusNotice = useRef("");

  useEffect(() => {
    if (!video) {
      generate.reset();
      setGeneratedFor(null);
      autoStartedFor.current = null;
      setPublishError("");
      setPublishResult(null);
      return;
    }
    setPlatform("youtube");
    setTitle("");
    setCaption("");
    setHashtags([]);
    setGeneratedFor(null);
    setConnectionId("");
    setPrivacyStatus("private");
    setPrivacyLevel("");
    setPublishError("");
    setPublishResult(null);
    if (autoStartedFor.current !== video.id) {
      autoStartedFor.current = video.id;
      generate.mutate({ id: video.id }, { onSuccess: () => setGeneratedFor(video.id) });
    }
  }, [video?.id]);

  const copy = generatedFor === video?.id
    ? generate.data?.copies.find((item) => item.platform === platform)
    : undefined;

  useEffect(() => {
    if (copy) {
      setCaption(copy.caption);
      setTitle(copy.title);
      setHashtags(copy.hashtags);
    }
  }, [copy]);

  const connections = (connectionsQuery.data ?? []) as SocialConnection[];
  const providerStatuses = (providersQuery.data ?? []) as SocialProviderStatus[];
  const platformConnections = connections.filter((item) => item.provider === platform);
  const selectedConnection = platformConnections.find((item) => item.id === connectionId)
    ?? platformConnections[0];
  const configuredStatus = providerStatuses.find((item) => item.provider === platform);
  const creatorOptions = useGetSocialCreatorOptions(
    platform === "tiktok" ? selectedConnection?.id ?? "" : "",
    {
      query: {
        queryKey: getGetSocialCreatorOptionsQueryKey(platform === "tiktok" ? selectedConnection?.id ?? "" : ""),
        enabled: Boolean(video && platform === "tiktok" && selectedConnection),
      },
    },
  );
  const publishStatus = useGetSocialPublishStatus(
    publishResult?.connectionId ?? "",
    publishResult?.publishId ?? "",
    {
      query: {
        queryKey: getGetSocialPublishStatusQueryKey(publishResult?.connectionId ?? "", publishResult?.publishId ?? ""),
        enabled: Boolean(publishResult?.provider === "tiktok"),
        refetchInterval: (query) => query.state.data?.status === "processing" ? 3000 : false,
      },
    },
  );

  useEffect(() => {
    if (!platformConnections.length) {
      setConnectionId("");
      return;
    }
    if (!platformConnections.some((item) => item.id === connectionId)) {
      setConnectionId(platformConnections[0]!.id);
    }
  }, [platform, connections, connectionId]);

  useEffect(() => {
    const options = creatorOptions.data?.privacyLevelOptions ?? [];
    if (options.length && !options.includes(privacyLevel)) {
      setPrivacyLevel(options.includes("SELF_ONLY") ? "SELF_ONLY" : options[0]!);
    }
  }, [creatorOptions.data, privacyLevel]);

  useEffect(() => {
    if (publishResult?.provider !== "tiktok" || !publishStatus.data) return;
    if (publishStatus.data.status === "processing") return;
    const key = `${publishResult.publishId}:${publishStatus.data.status}`;
    if (lastStatusNotice.current === key) return;
    lastStatusNotice.current = key;
    if (publishStatus.data.status === "published") {
      notify(publishStatus.data.message || t("TikTok published your video"));
      setPublishResult((current) => current ? {
        ...current,
        url: publishStatus.data?.url ?? current.url,
        message: publishStatus.data?.message ?? current.message,
      } : current);
    } else if (publishStatus.data.status === "failed") {
      setPublishError(publishStatus.data.message || t("TikTok could not publish the video"));
    }
  }, [publishResult?.publishId, publishStatus.data, notify, t]);

  const copyShareText = async () => {
    if (!copy) return;
    try {
      await copyToClipboard(makeShareText(copy, title, caption, hashtags));
      notify(t("Caption and hashtags copied"));
    } catch {
      notify(t("Could not copy share text. Select and copy it manually."));
    }
  };

  const openPlatform = () => {
    const target = platforms.find((item) => item.id === platform)!;
    window.open(target.uploadUrl, "_blank", "noopener,noreferrer");
  };

  const startConnect = () => {
    if (!video || platform === "instagram") return;
    window.location.assign(`/api/social/oauth/${platform}/start`);
  };

  const publishVideo = () => {
    if (!video || !copy || !selectedConnection || platform === "instagram") return;
    setPublishError("");
    setPublishResult(null);
    lastStatusNotice.current = "";
    publish.mutate(
      {
        id: video.id,
        data: {
          provider: platform,
          connectionId: selectedConnection.id,
          title: title.trim() || copy.title,
          caption: caption.trim(),
          hashtags,
          ...(platform === "youtube" ? { privacyStatus } : {}),
          ...(platform === "tiktok" ? {
            privacyLevel: privacyLevel || "SELF_ONLY",
            disableComments,
            disableDuet,
            disableStitch,
          } : {}),
        },
      },
      {
        onSuccess: (result) => {
          if (result.provider === "youtube") {
            void queryClient.invalidateQueries({ queryKey: getListDownloadedVideosQueryKey() });
          }
          setPublishResult({
            provider: result.provider,
            connectionId: selectedConnection.id,
            publishId: result.publishedId,
            url: result.url,
            message: result.message,
          });
          notify(result.message);
        },
        onError: (error) => setPublishError(errorMessage(error)),
      },
    );
  };

  const generateCopy = () => {
    if (!video) return;
    autoStartedFor.current = video.id;
    generate.mutate({ id: video.id }, { onSuccess: () => setGeneratedFor(video.id) });
  };

  return (
    <Dialog open={Boolean(video)} onOpenChange={(open) => { if (!open) onClose(); }}>
      {video && (
        <DialogContent className="director-dialog share-dialog" data-testid="dialog-video-share">
          <DialogHeader className="director-dialog-header share-dialog-header">
            <span className="mono share-kicker"><Sparkles size={12}/> {t("PREVIEW & GUIDED SHARING")}</span>
            <DialogTitle className="director-dialog-title">{video.title || t("Rendered video")}</DialogTitle>
            <DialogDescription className="director-dialog-copy">
              {t("Preview your MP4, choose a platform, and prepare its caption and hashtags.")}
            </DialogDescription>
          </DialogHeader>

          <div className="share-dialog-grid">
            <div className="share-preview-column">
              <video
                className={`share-video ${video.aspectRatio === "9:16" ? "vertical" : ""}`}
                controls
                playsInline
                preload="metadata"
                src={`/api/videos/downloads/${video.id}/preview`}
                aria-label={`${t("Preview of")} ${video.title}`}
                data-testid="video-saved-preview"
              />
              <div className="share-video-meta mono">
                <span>{video.aspectRatio} · {video.durationSeconds}s</span>
                <span>{new Date(video.createdAt).toLocaleDateString()}</span>
              </div>
              <a className="btn btn-outline share-download" href={`/api/videos/downloads/${video.id}/file`} data-testid="button-share-download">
                <Download size={14}/>{t("Download MP4")}
              </a>
            </div>

            <div className="share-copy-column">
              <span className="field-label">{t("Choose a platform")}</span>
              <div className="share-platforms" role="tablist" aria-label={t("Social platforms")}>
                {platforms.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={platform === item.id}
                      className={`share-platform ${platform === item.id ? "selected" : ""}`}
                      data-testid={`tab-share-${item.id}`}
                      onClick={() => setPlatform(item.id)}
                    >
                      <Icon size={14}/>{item.label}
                    </button>
                  );
                })}
              </div>

              {!copy && !generate.isPending && !generate.isError && (
                <div className="share-copy-intro" data-testid="panel-share-copy-intro">
              <p>{t("Generate captions and relevant hashtags for all four platforms. This uses Replit AI credits; suggestions are not live trend rankings.")}</p>
                  <button type="button" className="btn btn-primary" data-testid="button-generate-share-copy" disabled={generate.isPending} onClick={generateCopy}><Sparkles size={14}/>{t("Generate captions & hashtags")}</button>
                </div>
              )}
              {generate.isPending && <div className="share-loading" role="status" aria-live="polite" data-testid="status-share-copy-loading"><i/><span>{t("Writing platform-specific share copy…")}</span></div>}
              {generate.isError && (
                <div className="share-copy-error" role="alert" data-testid="status-share-copy-error">
                  <p>{t("Could not generate captions and hashtags.")}</p>
                  <button type="button" className="text-link" data-testid="button-retry-share-copy" onClick={generateCopy}>{t("Try again")}</button>
                </div>
              )}

              {copy && (
                <>
                  {(platform === "youtube" || platform === "facebook") && <label className="share-field">{t("Video title")}<input value={title} maxLength={100} onChange={(event) => setTitle(event.target.value)} aria-label={t("Video title")}/></label>}
                  <label className="share-field">{t("Caption")}<textarea value={caption} maxLength={1600} onChange={(event) => setCaption(event.target.value)} data-testid="input-share-caption"/></label>
                  <div className="share-tags-field">
                    <div className="share-tags-heading"><span className="field-label">{t("Suggested hashtags")}</span><small>{t("Tap tags to include or exclude")}</small></div>
                    <div className="share-tags">
                      {copy.hashtags.map((tag) => (
                        <button
                          type="button"
                          key={tag}
                          className={`share-tag ${hashtags.includes(tag) ? "included" : ""}`}
                          aria-pressed={hashtags.includes(tag)}
                          onClick={() => setHashtags((current) => current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag])}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                  {platform === "youtube" && (
                    <label className="share-field">{t("YouTube visibility")}
                      <select value={privacyStatus} onChange={(event) => setPrivacyStatus(event.target.value as typeof privacyStatus)} data-testid="select-youtube-visibility">
                        <option value="private">{t("Private — only you")}</option>
                        <option value="unlisted">{t("Unlisted — link only")}</option>
                        <option value="public">{t("Public")}</option>
                      </select>
                    </label>
                  )}
                  {platform === "tiktok" && selectedConnection && (
                    <div className="share-tiktok-options" data-testid="panel-tiktok-options">
                      <label className="share-field">{t("TikTok visibility")}
                        <select value={privacyLevel} onChange={(event) => setPrivacyLevel(event.target.value)} disabled={creatorOptions.isLoading || !(creatorOptions.data?.privacyLevelOptions.length)} data-testid="select-tiktok-visibility">
                          {(creatorOptions.data?.privacyLevelOptions ?? []).map((option) => <option key={option} value={option}>{t(option.replaceAll("_", " "))}</option>)}
                        </select>
                      </label>
                      {creatorOptions.isLoading && <small className="share-note">{t("Loading current TikTok account options…")}</small>}
                      {creatorOptions.isError && <div className="share-copy-error" role="alert">{errorMessage(creatorOptions.error)}</div>}
                      <div className="share-tiktok-toggles">
                        <label><input type="checkbox" checked={disableComments} onChange={(event) => setDisableComments(event.target.checked)}/>{t("Turn off comments")}</label>
                        <label><input type="checkbox" checked={disableDuet} onChange={(event) => setDisableDuet(event.target.checked)}/>{t("Turn off Duet")}</label>
                        <label><input type="checkbox" checked={disableStitch} onChange={(event) => setDisableStitch(event.target.checked)}/>{t("Turn off Stitch")}</label>
                      </div>
                      {creatorOptions.data?.maxVideoDurationSeconds && video.durationSeconds > creatorOptions.data.maxVideoDurationSeconds && (
                        <small className="share-publish-error">{t("This video is longer than the TikTok limit for this account.")}</small>
                      )}
                    </div>
                  )}
                  {platform !== "instagram" && (
                    <div className="share-account-choice">
                      <label className="share-field">{t(platform === "youtube" ? "Post to YouTube channel" : "Post to account")}
                        {platformConnections.length ? (
                          <select value={selectedConnection?.id ?? ""} onChange={(event) => setConnectionId(event.target.value)} data-testid="select-publish-account">
                            {platformConnections.map((account) => <option key={account.id} value={account.id}>{account.accountName}</option>)}
                          </select>
                        ) : <span className="share-no-account">{t("No authorized account connected.")}</span>}
                      </label>
                      {platform === "youtube" && selectedConnection?.profileUrl && (
                        <a className="share-selected-channel" href={selectedConnection.profileUrl} target="_blank" rel="noreferrer" data-testid="link-selected-youtube-channel">
                          {t("Open selected YouTube channel")} <ExternalLink size={12}/>
                        </a>
                      )}
                      {!selectedConnection && configuredStatus?.configured && (
                        <button type="button" className="text-link" onClick={() => window.location.assign("/settings")}>{t("Connect an account in Settings")} <ExternalLink size={12}/></button>
                      )}
                      {!selectedConnection && !configuredStatus?.configured && (
                        <small className="share-note">{t(configuredStatus?.note ?? "Provider setup is required before an account can connect.")}</small>
                      )}
                    </div>
                  )}
                  <small className="share-note" data-testid="note-share-trends">{t("AI creates relevance-focused suggestions with Replit AI credits. They are not live trend rankings.")}</small>
                  {publishError && <div className="share-publish-error" role="alert" data-testid="status-publish-error">{t(publishError)}</div>}
                  {publishResult && (
                    <div className="share-publish-result" role="status" data-testid="status-publish-result">
                      <span>{t(publishStatus.data?.message ?? publishResult.message)}</span>
                      {publishResult.url && <a href={publishResult.url} target="_blank" rel="noreferrer">{t("View post")} <ExternalLink size={12}/></a>}
                      {publishResult.provider === "tiktok" && publishStatus.data?.status === "processing" && <span className="share-progress"><LoaderCircle size={13}/>{t("Checking TikTok processing status…")}</span>}
                      {publishResult.provider === "tiktok" && publishStatus.isError && <button type="button" className="text-link" onClick={() => publishStatus.refetch()}>{t("Check status again")}</button>}
                    </div>
                  )}
                  <div className="share-actions">
                    <button type="button" className="btn btn-outline" data-testid="button-copy-share-text" onClick={copyShareText}><Copy size={14}/>{t("Copy share text")}</button>
                    <button type="button" className="btn btn-primary" data-testid="button-open-social-platform" onClick={openPlatform}><ExternalLink size={14}/>{t("Open")} {platforms.find((item) => item.id === platform)?.label}</button>
                  </div>
                  {platform !== "instagram" && <button type="button" className="btn btn-primary share-publish-button" disabled={!selectedConnection || publish.isPending || (platform === "tiktok" && (creatorOptions.isLoading || creatorOptions.isError || !privacyLevel))} onClick={publishVideo} data-testid="button-publish-video">
                    {publish.isPending ? <><LoaderCircle size={14} className="share-spin-icon"/>{t("Uploading video…")}</> : <>{t("Publish to")} {platforms.find((item) => item.id === platform)?.label}</>}
                  </button>}
                  <p className="share-upload-note">{t(platform === "instagram" ? "Instagram sharing remains manual: copy the generated text and upload the MP4 yourself." : "Publishing begins only when you press the button. Provider review, permissions, and posting limits still apply.")}</p>
                </>
              )}
            </div>
          </div>
        </DialogContent>
      )}
    </Dialog>
  );
}
