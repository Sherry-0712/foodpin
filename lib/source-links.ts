/**
 * 影片／貼文連結解析（只解析網址文字，不擷取任何平台內容、不需要 API Key）。
 * 規則與資料庫 restaurants_source_url_format、source_platform、source_key 一致。
 *
 * 之後要加入新平台（例如 TikTok）：
 *   1. 在 PLATFORMS 加一筆
 *   2. 在 parseSourceUrl 加一個解析分支
 *   3. 新增 migration 擴充資料庫的三個對應規則
 */

export const PLATFORMS = {
  instagram: { label: "Instagram" },
  youtube: { label: "YouTube" },
} as const;
export type SourcePlatform = keyof typeof PLATFORMS;

export type SourceKind = "reel" | "post" | "short" | "video";

export const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
  reel: "IG Reels",
  post: "IG 貼文",
  short: "YT Shorts",
  video: "YouTube 影片",
};

export type ParsedSourceUrl = {
  platform: SourcePlatform;
  kind: SourceKind;
  /** 平台上的內容代碼，用於判斷重複收藏 */
  key: string;
  /** 去除追蹤參數後的標準網址 */
  url: string;
};

const IG_RE =
  /^https:\/\/(www\.|m\.)?instagram\.com\/([A-Za-z0-9._]+\/)?(reels?|p)\/([A-Za-z0-9_-]+)\/?([?#].*)?$/;
const YT_SHORTS_RE = /^https:\/\/((www|m)\.)?youtube\.com\/shorts\/([A-Za-z0-9_-]{6,20})([/?&#].*)?$/;
const YT_WATCH_RE = /^https:\/\/((www|m)\.)?youtube\.com\/watch\?(.*&)?v=([A-Za-z0-9_-]{6,20})([&#].*)?$/;
const YT_SHORT_LINK_RE = /^https:\/\/youtu\.be\/([A-Za-z0-9_-]{6,20})([?#].*)?$/;

function normalizeInput(input: string): string {
  let value = input.trim();
  // 從分享文字中取出第一個網址（例如「看這間！https://...」）
  const embedded = value.match(/https?:\/\/\S+/i);
  if (embedded) value = embedded[0];
  // 常見情況：直接貼上沒有 https:// 的網址
  if (/^((www|m)\.)?(instagram\.com|youtube\.com)\//i.test(value) || /^youtu\.be\//i.test(value)) {
    value = `https://${value}`;
  }
  return value.replace(/^http:\/\//i, "https://");
}

export function parseSourceUrl(input: string): ParsedSourceUrl | null {
  if (!input.trim()) return null;
  const value = normalizeInput(input);

  const ig = value.match(IG_RE);
  if (ig) {
    const kind: SourceKind = ig[3] === "p" ? "post" : "reel";
    const key = ig[4];
    return { platform: "instagram", kind, key, url: `https://www.instagram.com/${kind === "post" ? "p" : "reel"}/${key}/` };
  }

  const shorts = value.match(YT_SHORTS_RE);
  if (shorts) {
    const key = shorts[3];
    return { platform: "youtube", kind: "short", key, url: `https://www.youtube.com/shorts/${key}` };
  }

  const videoId = value.match(YT_WATCH_RE)?.[4] ?? value.match(YT_SHORT_LINK_RE)?.[1];
  if (videoId) {
    return { platform: "youtube", kind: "video", key: videoId, url: `https://www.youtube.com/watch?v=${videoId}` };
  }

  return null;
}

/** 依已儲存的網址判斷按鈕文字，例如「IG Reels」「YT Shorts」 */
export function sourceLabel(url: string | null | undefined): string | null {
  if (!url) return null;
  const parsed = parseSourceUrl(url);
  return parsed ? SOURCE_KIND_LABEL[parsed.kind] : "影片連結";
}

/**
 * YouTube 官方公開的影片縮圖網址（不需要 API Key）。
 * 只用來「顯示」，不會下載或存進 Storage；使用者自己上傳的照片永遠優先。
 * Instagram 沒有開放免費的取得方式，因此沒有對應功能。
 */
export function youtubeThumbnailUrl(sourceUrl: string | null | undefined): string | null {
  if (!sourceUrl) return null;
  const parsed = parseSourceUrl(sourceUrl);
  if (parsed?.platform !== "youtube") return null;
  return `https://i.ytimg.com/vi/${encodeURIComponent(parsed.key)}/hqdefault.jpg`;
}

/** 餐廳封面：自己上傳的照片 → YouTube 縮圖 → 沒有（顯示預設圖示） */
export function resolveCoverUrl(
  coverPath: string | null | undefined,
  sourceUrl: string | null | undefined,
  signed: Map<string, string>,
): string | null {
  return (coverPath ? signed.get(coverPath) : undefined) ?? youtubeThumbnailUrl(sourceUrl);
}
