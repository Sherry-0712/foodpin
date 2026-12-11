"use server";

import { resolveGoogleMapsLink } from "@/lib/maps/resolve-link";
import { findNearestStation, geocodeAddress, reverseGeocode, type LookupResult, type NearestStation } from "@/lib/places/lookup";
import {
  addressQueryVariants,
  parseTaiwanAddress,
  placeNameFromGoogleMapsUrl,
  placeTextFromGoogleMapsUrl,
  type ReverseAddress,
} from "@/lib/places/parse";
import { createClient } from "@/lib/supabase/server";
import { extractCoordsFromGoogleMapsUrl, isGoogleMapsShortLink } from "@/lib/validation/restaurant";

/**
 * 表單用的地點查詢（只開放給登入的使用者，避免被當成公開的免費查詢服務）。
 * 分成三個動作，讓前端可以同時查地址與捷運站，任一個慢或失敗都不影響另一個。
 */

async function isSignedIn(): Promise<boolean> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return Boolean(data?.claims?.sub);
}

function validCoords(lat: unknown, lng: unknown): { lat: number; lng: number } | null {
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export type ResolvedLink =
  | {
      ok: true;
      coords: { lat: number; lng: number } | null;
      /** 座標是依地址推算的（手機分享連結沒有座標時），可能有些微誤差 */
      approximate: boolean;
      placeName: string | null;
      /** Google 提供的地址文字（手機分享連結常有） */
      address: string | null;
      city: string | null;
      district: string | null;
    }
  | { ok: false; reason: "invalid" | "unavailable" | "unauthenticated" };

/**
 * Google Maps 連結 → 座標與地址。
 *   - 完整網址：直接取座標
 *   - 短網址：在伺服器展開；展開後有座標就用座標，
 *     沒有座標（手機 App 分享常見）就取出 Google 提供的地址，再依地址推算座標
 */
export async function resolveMapsLinkAction(url: string): Promise<ResolvedLink> {
  if (typeof url !== "string" || !url.trim() || url.length > 1000) return { ok: false, reason: "invalid" };
  if (!(await isSignedIn())) return { ok: false, reason: "unauthenticated" };
  const trimmed = url.trim();
  const empty = { approximate: false, address: null, city: null, district: null };

  const direct = extractCoordsFromGoogleMapsUrl(trimmed);
  if (direct) return { ok: true, coords: direct, placeName: placeNameFromGoogleMapsUrl(trimmed), ...empty };
  if (!isGoogleMapsShortLink(trimmed)) return { ok: false, reason: "invalid" };

  const resolved = await resolveGoogleMapsLink(trimmed);
  if (!resolved) return { ok: false, reason: "unavailable" };
  // 只記錄網域與路徑（方便在 Vercel Logs 排查），不記錄完整查詢字串
  try {
    const u = new URL(resolved.url);
    console.info(`[places] 短網址展開為 ${u.hostname}${u.pathname.slice(0, 40)}（${resolved.coords ? "有" : "沒有"}座標）`);
  } catch {}

  const text = placeTextFromGoogleMapsUrl(resolved.url);
  const placeName = text.name ?? placeNameFromGoogleMapsUrl(resolved.url);
  const area = text.address ? parseTaiwanAddress(text.address) : { city: null, district: null };
  const base = { placeName, address: text.address, city: area.city, district: area.district };

  if (resolved.coords) return { ok: true, coords: resolved.coords, approximate: false, ...base };
  if (!text.address) return { ok: true, coords: null, approximate: false, ...base };

  const geo = await geocodeAddress(addressQueryVariants(text.address));
  const coords = geo.ok && geo.data ? { lat: geo.data.lat, lng: geo.data.lng } : null;
  return { ok: true, coords, approximate: Boolean(coords), ...base };
}

export async function lookupAddressAction(
  lat: number,
  lng: number,
): Promise<LookupResult<ReverseAddress> | { ok: false; reason: "unauthenticated" | "invalid" }> {
  const coords = validCoords(lat, lng);
  if (!coords) return { ok: false, reason: "invalid" };
  if (!(await isSignedIn())) return { ok: false, reason: "unauthenticated" };
  return reverseGeocode(coords.lat, coords.lng);
}

export async function lookupStationAction(
  lat: number,
  lng: number,
): Promise<LookupResult<NearestStation | null> | { ok: false; reason: "unauthenticated" | "invalid" }> {
  const coords = validCoords(lat, lng);
  if (!coords) return { ok: false, reason: "invalid" };
  if (!(await isSignedIn())) return { ok: false, reason: "unauthenticated" };
  return findNearestStation(coords.lat, coords.lng);
}
