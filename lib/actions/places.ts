"use server";

import { resolveGoogleMapsLink } from "@/lib/maps/resolve-link";
import { findNearestStation, reverseGeocode, type LookupResult, type NearestStation } from "@/lib/places/lookup";
import { placeNameFromGoogleMapsUrl, type ReverseAddress } from "@/lib/places/parse";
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
  | { ok: true; coords: { lat: number; lng: number } | null; placeName: string | null }
  | { ok: false; reason: "invalid" | "unavailable" | "unauthenticated" };

/** Google Maps 連結 → 座標（短網址會先在伺服器展開） */
export async function resolveMapsLinkAction(url: string): Promise<ResolvedLink> {
  if (typeof url !== "string" || !url.trim() || url.length > 1000) return { ok: false, reason: "invalid" };
  if (!(await isSignedIn())) return { ok: false, reason: "unauthenticated" };
  const trimmed = url.trim();
  const direct = extractCoordsFromGoogleMapsUrl(trimmed);
  if (direct) return { ok: true, coords: direct, placeName: placeNameFromGoogleMapsUrl(trimmed) };
  if (!isGoogleMapsShortLink(trimmed)) return { ok: false, reason: "invalid" };
  const resolved = await resolveGoogleMapsLink(trimmed);
  if (!resolved) return { ok: false, reason: "unavailable" };
  return { ok: true, coords: resolved.coords, placeName: placeNameFromGoogleMapsUrl(resolved.url) };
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
