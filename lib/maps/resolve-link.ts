import "server-only";

import { extractCoordsFromGoogleMapsUrl } from "@/lib/validation/restaurant";

/** 只允許跟隨到 Google 的網域，避免被拿來連線到任意網址 */
const ALLOWED_HOSTS = /^(maps\.app\.goo\.gl|goo\.gl|(www\.|maps\.)?google\.com(\.[a-z]{2})?)$/i;
const MAX_REDIRECTS = 4;

/**
 * 展開 Google Maps 短網址：只讀取轉址標頭（Location），不下載、不解析任何網頁內容。
 * 回傳展開後的網址與其中的座標（若網址包含座標）。
 */
export async function resolveGoogleMapsLink(
  input: string,
): Promise<{ url: string; coords: { lat: number; lng: number } | null } | null> {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || !ALLOWED_HOSTS.test(url.hostname)) return null;

  for (let i = 0; i <= MAX_REDIRECTS; i++) {
    const coords = extractCoordsFromGoogleMapsUrl(url.toString());
    if (coords) return { url: url.toString(), coords };

    let res: Response;
    try {
      res = await fetch(url, {
        method: "GET",
        redirect: "manual",
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
        headers: { "user-agent": "Mozilla/5.0 (FoodPin link resolver)" },
      });
    } catch {
      return null;
    }
    // 不讀取內容，立即釋放
    await res.body?.cancel().catch(() => {});

    const location = res.headers.get("location");
    if (!location || res.status < 300 || res.status >= 400) {
      return { url: url.toString(), coords: null };
    }
    let next: URL;
    try {
      next = new URL(location, url);
    } catch {
      return null;
    }
    if (next.protocol !== "https:" || !ALLOWED_HOSTS.test(next.hostname)) {
      return { url: url.toString(), coords: null };
    }
    url = next;
  }
  return { url: url.toString(), coords: extractCoordsFromGoogleMapsUrl(url.toString()) };
}
