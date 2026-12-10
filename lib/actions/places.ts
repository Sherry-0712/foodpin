"use server";

import { resolveGoogleMapsLink } from "@/lib/maps/resolve-link";
import { placeNameFromGoogleMapsUrl } from "@/lib/places/parse";
import { findNearestStation, reverseGeocode } from "@/lib/places/lookup";
import { createClient } from "@/lib/supabase/server";
import { extractCoordsFromGoogleMapsUrl } from "@/lib/validation/restaurant";

export type PlaceDetails = {
  coords: { lat: number; lng: number } | null;
  placeName: string | null;
  city: string | null;
  district: string | null;
  address: string | null;
  station: string | null;
  line: string | null;
  walkingMinutes: number | null;
  stationDistance: number | null;
};

const EMPTY: PlaceDetails = {
  coords: null,
  placeName: null,
  city: null,
  district: null,
  address: null,
  station: null,
  line: null,
  walkingMinutes: null,
  stationDistance: null,
};

function validCoords(lat: unknown, lng: unknown): { lat: number; lng: number } | null {
  if (typeof lat !== "number" || typeof lng !== "number") return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

/**
 * 表單用：從 Google Maps 連結（含手機分享短網址）或座標，查出地址與最近捷運站。
 * 只開放給登入的使用者，避免被當成免費的公開查詢服務。
 */
export async function lookupPlaceDetails(input: {
  mapsUrl?: string;
  lat?: number;
  lng?: number;
}): Promise<PlaceDetails> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return EMPTY;

  let coords = validCoords(input.lat, input.lng);
  let placeName: string | null = null;

  if (typeof input.mapsUrl === "string" && input.mapsUrl.length <= 1000 && input.mapsUrl.trim()) {
    const direct = extractCoordsFromGoogleMapsUrl(input.mapsUrl);
    const resolved = direct ? { url: input.mapsUrl, coords: direct } : await resolveGoogleMapsLink(input.mapsUrl);
    if (resolved) {
      coords = resolved.coords ?? coords;
      placeName = placeNameFromGoogleMapsUrl(resolved.url);
    }
  }
  if (!coords) return { ...EMPTY, placeName };

  const [addr, station] = await Promise.all([
    reverseGeocode(coords.lat, coords.lng),
    findNearestStation(coords.lat, coords.lng),
  ]);

  return {
    coords,
    placeName,
    city: addr?.city ?? null,
    district: addr?.district ?? null,
    address: addr?.address ?? null,
    station: station?.name ?? null,
    line: station?.line ?? null,
    walkingMinutes: station?.walkingMinutes ?? null,
    stationDistance: station?.distance ?? null,
  };
}
