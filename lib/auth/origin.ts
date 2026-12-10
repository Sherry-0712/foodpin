import "server-only";

import { headers } from "next/headers";

import { siteUrl } from "@/lib/env";

/**
 * 取得目前網站的網址，用於 Email 驗證信與重設密碼信的回呼連結。
 * 優先使用 NEXT_PUBLIC_SITE_URL；未設定時從請求標頭推得（例如 Vercel Preview）。
 */
export async function getSiteOrigin(): Promise<string> {
  if (process.env.NEXT_PUBLIC_SITE_URL) return siteUrl;
  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  return host ? `${proto}://${host}` : siteUrl;
}
