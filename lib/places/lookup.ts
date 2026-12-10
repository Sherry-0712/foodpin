import "server-only";

import { siteUrl } from "@/lib/env";

import {
  estimateWalkingMinutes,
  parseNominatimAddress,
  pickLine,
  pickNearestStation,
  type ReverseAddress,
} from "./parse";

/**
 * 依座標查詢地址與最近捷運站（使用 OpenStreetMap 的免費服務，不需要 API Key）。
 *   - Nominatim 使用規範：每秒最多 1 次、需提供可辨識的 User-Agent
 *   - Overpass：公共服務，適合少量查詢
 * 只在使用者按下或貼上連結時查詢一次，朋友間使用的量遠低於限制。
 */
const USER_AGENT = `FoodPin/1.0 (+${siteUrl})`;
const NOMINATIM = "https://nominatim.openstreetmap.org/reverse";
const OVERPASS = "https://overpass-api.de/api/interpreter";

/** 搜尋捷運站的範圍（公尺）：超過約 20 分鐘步行就不算「最近捷運站」 */
const STATION_RADIUS = 1500;

export async function reverseGeocode(lat: number, lng: number): Promise<ReverseAddress | null> {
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
      headers: { "user-agent": USER_AGENT, accept: "application/json" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { address?: Record<string, string> };
    return parseNominatimAddress(json.address);
  } catch {
    return null;
  }
}

async function overpass<T>(query: string): Promise<T | null> {
  try {
    const res = await fetch(OVERPASS, {
      method: "POST",
      headers: { "user-agent": USER_AGENT, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ data: query }).toString(),
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

type OverpassResult = {
  elements: {
    type: string;
    id: number;
    lat?: number;
    lon?: number;
    center?: { lat: number; lon: number };
    tags?: Record<string, string>;
  }[];
};

export type NearestStation = { name: string; line: string | null; walkingMinutes: number; distance: number };

export async function findNearestStation(lat: number, lng: number): Promise<NearestStation | null> {
  const around = `around:${STATION_RADIUS},${lat},${lng}`;
  const stations = await overpass<OverpassResult>(`[out:json][timeout:10];
(
  node(${around})[railway=station][station~"^(subway|light_rail|monorail)$"];
  node(${around})[railway=station][subway=yes];
  node(${around})[railway=station][light_rail=yes];
  node(${around})[railway=tram_stop];
);
out tags;`);
  if (!stations) return null;

  const nearest = pickNearestStation(stations.elements, { lat, lng });
  if (!nearest) return null;

  // 查這個站所屬的路線（捷運／輕軌優先，避開台鐵、高鐵）
  const routes = await overpass<OverpassResult>(`[out:json][timeout:10];
(
  node(around:250,${nearest.lat},${nearest.lng})[public_transport=stop_position];
  node(around:250,${nearest.lat},${nearest.lng})[railway~"^(station|stop|tram_stop)$"];
)->.n;
rel(bn.n)[type=route][route~"^(subway|light_rail|tram|monorail)$"];
out tags;`);

  return {
    name: nearest.name,
    line: routes ? pickLine(routes.elements) : null,
    walkingMinutes: estimateWalkingMinutes(nearest.distance),
    distance: Math.round(nearest.distance),
  };
}
