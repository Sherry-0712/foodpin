import "server-only";

import { siteUrl } from "@/lib/env";

import {
  estimateWalkingMinutes,
  linesForStation,
  parseNominatimAddress,
  pickNearestStation,
  type OverpassElement,
  type ReverseAddress,
} from "./parse";

/**
 * 依座標查詢地址與最近捷運站（OpenStreetMap 的免費服務，不需要 API Key）。
 *   - Nominatim：每秒最多 1 次、需提供可辨識的 User-Agent
 *   - Overpass：公共服務；主要伺服器忙碌時改用備援伺服器
 */
const USER_AGENT = `FoodPin/1.0 (+${siteUrl})`;
const NOMINATIM = "https://nominatim.openstreetmap.org/reverse";
const OVERPASS_SERVERS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

/** 搜尋捷運站的範圍（公尺）：超過約 20 分鐘步行就不算「最近捷運站」 */
const STATION_RADIUS = 1500;

export type LookupFailure = "timeout" | "unavailable";
export type LookupResult<T> = { ok: true; data: T } | { ok: false; reason: LookupFailure };

function failureOf(e: unknown): LookupFailure {
  return e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError") ? "timeout" : "unavailable";
}

export async function reverseGeocode(lat: number, lng: number): Promise<LookupResult<ReverseAddress>> {
  const url = new URL(NOMINATIM);
  url.search = new URLSearchParams({
    format: "jsonv2",
    lat: String(lat),
    lon: String(lng),
    zoom: "18",
    addressdetails: "1",
    "accept-language": "zh-TW",
  }).toString();
  try {
    const res = await fetch(url, {
      headers: { "user-agent": USER_AGENT, referer: siteUrl, accept: "application/json" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) {
      console.warn(`[places] Nominatim HTTP ${res.status}`);
      return { ok: false, reason: "unavailable" };
    }
    const json = (await res.json()) as { address?: Record<string, string> };
    return { ok: true, data: parseNominatimAddress(json.address) };
  } catch (e) {
    console.warn(`[places] Nominatim 失敗：${e instanceof Error ? e.message : e}`);
    return { ok: false, reason: failureOf(e) };
  }
}

/** 依序嘗試各個 Overpass 伺服器 */
async function overpass(query: string): Promise<LookupResult<OverpassElement[]>> {
  let last: LookupFailure = "unavailable";
  for (const server of OVERPASS_SERVERS) {
    try {
      const res = await fetch(server, {
        method: "POST",
        headers: { "user-agent": USER_AGENT, "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({ data: query }).toString(),
        signal: AbortSignal.timeout(9000),
        cache: "no-store",
      });
      if (!res.ok) {
        console.warn(`[places] Overpass ${server} HTTP ${res.status}`);
        last = "unavailable";
        continue;
      }
      const json = (await res.json()) as { elements?: OverpassElement[] };
      return { ok: true, data: json.elements ?? [] };
    } catch (e) {
      console.warn(`[places] Overpass ${server} 失敗：${e instanceof Error ? e.message : e}`);
      last = failureOf(e);
    }
  }
  return { ok: false, reason: last };
}

export type NearestStation = { name: string; line: string | null; walkingMinutes: number; distance: number };

/**
 * 一次查詢取得：附近的捷運／輕軌站（含座標）、站旁的停靠點、以及經過這些停靠點的路線。
 * 「out body」才會包含節點座標與路線成員。
 */
export async function findNearestStation(lat: number, lng: number): Promise<LookupResult<NearestStation | null>> {
  const around = `around:${STATION_RADIUS},${lat},${lng}`;
  const result = await overpass(`[out:json][timeout:15];
(
  node(${around})[railway=station][station~"^(subway|light_rail|monorail)$"];
  node(${around})[railway=station][subway=yes];
  node(${around})[railway=station][light_rail=yes];
  node(${around})[railway=tram_stop];
)->.st;
.st out body;
node(around.st:250)[public_transport=stop_position]->.sp;
.sp out skel;
(rel(bn.st)[type=route][route~"^(subway|light_rail|tram|monorail)$"];rel(bn.sp)[type=route][route~"^(subway|light_rail|tram|monorail)$"];);
out body;`);
  if (!result.ok) return result;

  const nearest = pickNearestStation(result.data, { lat, lng });
  if (!nearest) return { ok: true, data: null };
  return {
    ok: true,
    data: {
      name: nearest.name,
      line: linesForStation(result.data, nearest),
      walkingMinutes: estimateWalkingMinutes(nearest.distance),
      distance: Math.round(nearest.distance),
    },
  };
}

const NOMINATIM_SEARCH = "https://nominatim.openstreetmap.org/search";

/**
 * 依地址推算座標（Nominatim 搜尋）。
 * 先用完整地址，找不到再依序去掉樓層、門牌；兩次查詢間隔 1.1 秒以符合使用規範。
 * 回傳的 precision 表示用到哪一種寫法：exact（完整地址）或 street（只到路／巷）。
 */
export async function geocodeAddress(
  variants: string[],
): Promise<LookupResult<{ lat: number; lng: number; precision: "exact" | "street" } | null>> {
  let lastFailure: LookupFailure | null = null;
  for (let i = 0; i < variants.length && i < 3; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, 1100));
    const url = new URL(NOMINATIM_SEARCH);
    url.search = new URLSearchParams({
      q: variants[i],
      format: "jsonv2",
      countrycodes: "tw",
      limit: "1",
      "accept-language": "zh-TW",
    }).toString();
    try {
      const res = await fetch(url, {
        headers: { "user-agent": USER_AGENT, referer: siteUrl, accept: "application/json" },
        signal: AbortSignal.timeout(7000),
        cache: "no-store",
      });
      if (!res.ok) {
        console.warn(`[places] Nominatim search HTTP ${res.status}`);
        lastFailure = "unavailable";
        continue;
      }
      const list = (await res.json()) as { lat: string; lon: string }[];
      const hit = list[0];
      if (hit) {
        const lat = Number(hit.lat);
        const lng = Number(hit.lon);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          return { ok: true, data: { lat, lng, precision: i === 0 ? "exact" : "street" } };
        }
      }
    } catch (e) {
      console.warn(`[places] Nominatim search 失敗：${e instanceof Error ? e.message : e}`);
      lastFailure = failureOf(e);
    }
  }
  return lastFailure ? { ok: false, reason: lastFailure } : { ok: true, data: null };
}
