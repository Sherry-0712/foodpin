/**
 * 解析 OpenStreetMap 回傳的資料（純函式，方便測試）。
 * Nominatim：座標 → 地址；Overpass：座標附近的捷運／輕軌站與路線。
 */

const toTai = (s: string) => s.replace(/臺/g, "台");

export type ReverseAddress = { city: string | null; district: string | null; address: string | null };

type NominatimAddress = Record<string, string | undefined>;

/** 從 Nominatim 的 address 物件整理出台灣的縣市、行政區、地址 */
export function parseNominatimAddress(address: NominatimAddress | undefined | null): ReverseAddress {
  if (!address) return { city: null, district: null, address: null };
  const values = (keys: string[]) => keys.map((k) => address[k]).filter((v): v is string => Boolean(v)).map(toTai);

  const city = values(["city", "county", "state"]).find((v) => /(市|縣)$/.test(v)) ?? null;
  const district =
    values(["city_district", "district", "suburb", "town", "borough", "municipality", "village"]).find(
      (v) => /(區|鄉|鎮|市)$/.test(v) && v !== city,
    ) ?? null;

  const road = address.road ? toTai(address.road) : null;
  const houseRaw = address.house_number?.trim();
  const house = houseRaw ? (/號$/.test(houseRaw) ? houseRaw : `${houseRaw}號`) : null;
  const addr = road ? [city, district, road, house].filter(Boolean).join("") : null;

  return { city, district, address: addr };
}

export type StationCandidate = { id: number; name: string; lat: number; lng: number; distance: number };

export type OverpassElement = {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
  members?: { type: string; ref: number; role?: string }[];
};

const STATION_TAG = (t: Record<string, string> | undefined) =>
  Boolean(
    t &&
      ((t.railway === "station" && (/^(subway|light_rail|monorail)$/.test(t.station ?? "") || t.subway === "yes" || t.light_rail === "yes")) ||
        t.railway === "tram_stop"),
  );

/** 兩點間的直線距離（公尺） */
export function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const R = 6371000;
  const rad = (d: number) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** 站名整理：中文名稱優先、「臺」改「台」、去掉結尾的「站」（但保留「車站」，例如「台北車站」） */
export function cleanStationName(tags: Record<string, string> | undefined): string | null {
  const raw = tags?.["name:zh-Hant"] ?? tags?.["name:zh-TW"] ?? tags?.["name:zh"] ?? tags?.name;
  if (!raw) return null;
  let name = toTai(raw.trim()).replace(/\s*[(（].*[)）]\s*$/, "");
  if (name.endsWith("站") && !name.endsWith("車站")) name = name.slice(0, -1);
  return name || null;
}

/** 從 Overpass 結果挑出最近的站（同名站合併，取最近的出入口／節點） */
export function pickNearestStation(
  elements: OverpassElement[],
  origin: { lat: number; lng: number },
): StationCandidate | null {
  let best: StationCandidate | null = null;
  for (const el of elements) {
    if (el.type !== "node" || !STATION_TAG(el.tags)) continue;
    const lat = el.lat ?? el.center?.lat;
    const lng = el.lon ?? el.center?.lon;
    if (lat === undefined || lng === undefined) continue;
    const name = cleanStationName(el.tags);
    if (!name) continue;
    const distance = distanceMeters(origin, { lat, lng });
    if (!best || distance < best.distance) best = { id: el.id, name, lat, lng, distance };
  }
  return best;
}

/**
 * 找出某個站所屬的路線：
 * 路線（relation）的成員通常是站旁的「停靠點」（stop_position），
 * 因此取站點 250 公尺內的停靠點，再找包含這些停靠點（或站點本身）的路線。
 */
export function linesForStation(elements: OverpassElement[], station: StationCandidate): string | null {
  const nearbyStops = new Set<number>([station.id]);
  for (const el of elements) {
    if (el.type !== "node" || el.lat === undefined || el.lon === undefined || STATION_TAG(el.tags)) continue;
    if (distanceMeters(station, { lat: el.lat, lng: el.lon }) <= 250) nearbyStops.add(el.id);
  }
  const routes = elements.filter(
    (el) =>
      el.type === "relation" &&
      /^(subway|light_rail|tram|monorail)$/.test(el.tags?.route ?? "") &&
      el.members?.some((m) => m.type === "node" && nearbyStops.has(m.ref)),
  );
  return pickLine(routes);
}

/** 從路線（route relation）名稱取出簡短的路線名，例如「臺北捷運板南線：頂埔 → 南港展覽館」→「板南線」 */
export function lineNameFromRoute(tags: Record<string, string> | undefined): string | null {
  const raw = tags?.["name:zh-Hant"] ?? tags?.["name:zh"] ?? tags?.name;
  if (!raw) return null;
  let name = toTai(raw)
    .split(/[:：]/)[0]
    .replace(/\s*[(（].*?[)）]\s*/g, "")
    .trim();
  name = name.replace(/^(台北捷運|臺北捷運|新北捷運|桃園捷運|桃園機場捷運|台中捷運|高雄捷運|高雄輕軌)\s*/, "");
  if (/機場/.test(raw) && !name) name = "機場捷運";
  return name || null;
}

/** 從多條路線中挑一條（同一條線的不同方向只算一次；轉乘站取第一條） */
export function pickLine(routes: { tags?: Record<string, string> }[]): string | null {
  const names = [...new Set(routes.map((r) => lineNameFromRoute(r.tags)).filter((n): n is string => Boolean(n)))];
  return names[0] ?? null;
}

/** 依直線距離估算步行分鐘數（考慮道路繞行 1.3 倍、時速約 4.8 公里） */
export function estimateWalkingMinutes(distance: number): number {
  return Math.max(1, Math.round((distance * 1.3) / 80));
}

/** 從 Google Maps 網址取出地點名稱（/maps/place/<名稱>/...） */
export function placeNameFromGoogleMapsUrl(url: string): string | null {
  const m = url.match(/\/maps\/place\/([^/@?]+)/);
  if (!m) return null;
  try {
    const name = decodeURIComponent(m[1].replace(/\+/g, " ")).trim();
    return name && !/^-?\d+(\.\d+)?,\s*-?\d+(\.\d+)?$/.test(name) ? name : null;
  } catch {
    return null;
  }
}
