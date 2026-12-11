import "server-only";

import { cache } from "react";

import type { PlaceKind, RestaurantStatus } from "@/lib/constants/restaurant";
import { OTHER_CITIES, OTHER_CITIES_GROUP, getRegionGroup, type RegionGroup, MAIN_CITIES } from "@/lib/constants/regions";
import type { RestaurantFilters } from "@/lib/restaurants/filters";
import { toIlikePattern } from "@/lib/restaurants/filters";
import { createClient } from "@/lib/supabase/server";
import { summarizeRatings } from "@/lib/visits/summary";

export type TagRef = { id: string; name: string; color: string };

export type RestaurantListItem = {
  id: string;
  kind: PlaceKind;
  name: string;
  sourceUrl: string | null;
  coverImagePath: string | null;
  city: string | null;
  district: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  nearestMrtStation: string | null;
  mrtLine: string | null;
  walkingMinutes: number | null;
  cuisineType: string | null;
  budgetMin: number | null;
  budgetMax: number | null;
  visitDuration: string | null;
  status: RestaurantStatus;
  createdAt: string;
  createdBy: string | null;
  creatorName: string | null;
  tags: TagRef[];
  /** 所有成員的平均評分（沒有評分時為 null） */
  averageRating: number | null;
  visitCount: number;
};

const LIST_COLUMNS =
  "id, kind, name, source_url, cover_image_path, city, district, address, latitude, longitude, nearest_mrt_station, mrt_line, walking_minutes, cuisine_type, budget_min, budget_max, visit_duration, status, created_at, created_by, creator:profiles!restaurants_created_by_fkey(display_name), restaurant_tags(tag:tags(id, name, color)), visits:restaurant_visits(rating)";

/** 一個空間最多一次載入的餐廳數（朋友間使用綽綽有餘；之後需要時再改分頁） */
export const RESTAURANT_LIST_LIMIT = 500;

type ListRow = {
  id: string;
  kind: string;
  name: string;
  source_url: string | null;
  cover_image_path: string | null;
  city: string | null;
  district: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  nearest_mrt_station: string | null;
  mrt_line: string | null;
  walking_minutes: number | null;
  cuisine_type: string | null;
  budget_min: number | null;
  budget_max: number | null;
  visit_duration: string | null;
  status: string;
  created_at: string;
  created_by: string | null;
  creator: { display_name: string } | null;
  restaurant_tags: { tag: TagRef | null }[];
  visits: { rating: number | null }[];
};

function mapListRow(r: ListRow): RestaurantListItem {
  return {
    id: r.id,
    kind: r.kind === "attraction" ? "attraction" : "restaurant",
    name: r.name,
    sourceUrl: r.source_url,
    coverImagePath: r.cover_image_path,
    city: r.city,
    district: r.district,
    address: r.address,
    latitude: r.latitude,
    longitude: r.longitude,
    nearestMrtStation: r.nearest_mrt_station,
    mrtLine: r.mrt_line,
    walkingMinutes: r.walking_minutes,
    cuisineType: r.cuisine_type,
    budgetMin: r.budget_min,
    budgetMax: r.budget_max,
    visitDuration: r.visit_duration,
    status: r.status as RestaurantStatus,
    createdAt: r.created_at,
    createdBy: r.created_by,
    creatorName: r.creator?.display_name ?? null,
    tags: r.restaurant_tags.map((t) => t.tag).filter((t): t is TagRef => Boolean(t)),
    ...(() => {
      const s = summarizeRatings((r.visits ?? []).map((v) => ({ rating: v.rating === null ? null : Number(v.rating) })));
      return { averageRating: s.average, visitCount: s.visitCount };
    })(),
  };
}

/**
 * 依篩選條件列出空間內的餐廳。
 * 一律帶 workspace_id 條件；即使忘了，RLS 也只會回傳使用者有權限的空間。
 */
export async function listRestaurants(
  workspaceId: string,
  filters: RestaurantFilters,
): Promise<{ items: RestaurantListItem[]; truncated: boolean }> {
  const supabase = await createClient();
  const select = filters.tag ? `${LIST_COLUMNS}, tag_filter:restaurant_tags!inner(tag_id)` : LIST_COLUMNS;

  let query = supabase.from("restaurants").select(select).eq("workspace_id", workspaceId);
  if (filters.kind) query = query.eq("kind", filters.kind);

  if (filters.q) {
    const pattern = toIlikePattern(filters.q);
    if (pattern) {
      const v = `"${pattern}"`;
      query = query.or(
        `name.ilike.${v},address.ilike.${v},nearest_mrt_station.ilike.${v},cuisine_type.ilike.${v},district.ilike.${v}`,
      );
    }
  }
  if (filters.city === OTHER_CITIES_GROUP) {
    query = query.not("city", "in", `(${MAIN_CITIES.map((c) => `"${c}"`).join(",")})`).not("city", "is", null);
  } else if (filters.city) {
    query = query.eq("city", filters.city);
  }
  if (filters.district) query = query.eq("district", filters.district);
  if (filters.cuisine) query = query.eq("cuisine_type", filters.cuisine);
  if (filters.mrt) query = query.eq("nearest_mrt_station", filters.mrt);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.visited === "yes") query = query.in("status", ["visited", "revisit"]);
  if (filters.visited === "no") query = query.in("status", ["want_to_visit"]);
  if (filters.creator) query = query.eq("created_by", filters.creator);
  if (filters.tag) query = query.eq("tag_filter.tag_id", filters.tag);
  if (filters.budget) {
    if (filters.budget === "1000+") query = query.gte("budget_max", 1000);
    else query = query.lte("budget_min", Number(filters.budget));
  }

  switch (filters.sort) {
    case "oldest":
      query = query.order("created_at", { ascending: true });
      break;
    case "name":
      query = query.order("name", { ascending: true });
      break;
    case "budget_low":
      query = query.order("budget_min", { ascending: true, nullsFirst: false });
      break;
    case "budget_high":
      query = query.order("budget_max", { ascending: false, nullsFirst: false });
      break;
    default:
      query = query.order("created_at", { ascending: false });
  }

  const { data, error } = await query.limit(RESTAURANT_LIST_LIMIT + 1);
  if (error) throw new Error(`讀取餐廳失敗：${error.message}`);

  const rows = (data ?? []) as unknown as ListRow[];
  return {
    items: rows.slice(0, RESTAURANT_LIST_LIMIT).map(mapListRow),
    truncated: rows.length > RESTAURANT_LIST_LIMIT,
  };
}

export type RestaurantDetail = RestaurantListItem & {
  workspaceId: string;
  googleMapsUrl: string | null;
  openingHours: string | null;
  description: string | null;
  sharedNotes: string | null;
  updatedAt: string;
};

export async function getRestaurant(workspaceId: string, restaurantId: string): Promise<RestaurantDetail | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("restaurants")
    .select(`${LIST_COLUMNS}, workspace_id, google_maps_url, opening_hours, description, shared_notes, updated_at`)
    .eq("workspace_id", workspaceId)
    .eq("id", restaurantId)
    .maybeSingle();
  if (error) throw new Error(`讀取餐廳失敗：${error.message}`);
  if (!data) return null;

  const row = data as unknown as ListRow & {
    workspace_id: string;
    google_maps_url: string | null;
    opening_hours: string | null;
    description: string | null;
    shared_notes: string | null;
    updated_at: string;
  };
  return {
    ...mapListRow(row),
    workspaceId: row.workspace_id,
    googleMapsUrl: row.google_maps_url,
    openingHours: row.opening_hours,
    description: row.description,
    sharedNotes: row.shared_notes,
    updatedAt: row.updated_at,
  };
}

export type RestaurantFacetRow = {
  id: string;
  kind: string;
  name: string;
  city: string | null;
  district: string | null;
  cuisine_type: string | null;
  nearest_mrt_station: string | null;
  created_by: string | null;
  status: string;
  created_at: string;
};

/** 輕量欄位，用於篩選選項、地區統計、重複提示（同一次請求只查詢一次） */
export const getRestaurantFacets = cache(async (workspaceId: string): Promise<RestaurantFacetRow[]> => {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("restaurants")
    .select("id, kind, name, city, district, cuisine_type, nearest_mrt_station, created_by, status, created_at")
    .eq("workspace_id", workspaceId)
    .limit(5000);
  if (error) throw new Error(`讀取餐廳失敗：${error.message}`);
  return data ?? [];
});

function distinctSorted(values: (string | null)[]): string[] {
  return [...new Set(values.filter((v): v is string => Boolean(v)))].sort((a, b) => a.localeCompare(b, "zh-Hant"));
}

export type FilterOptions = {
  cities: string[];
  districtsByCity: Record<string, string[]>;
  cuisines: string[];
  /** 依種類分開的類型（餐廳類型／景點類型） */
  cuisinesByKind: Record<PlaceKind, string[]>;
  mrtStations: string[];
  /** 各種類的收藏數（分頁上顯示） */
  kindCounts: Record<PlaceKind | "all", number>;
};

export async function getFilterOptions(workspaceId: string): Promise<FilterOptions> {
  const rows = await getRestaurantFacets(workspaceId);
  const districtsByCity: Record<string, string[]> = {};
  for (const city of distinctSorted(rows.map((r) => r.city))) {
    districtsByCity[city] = distinctSorted(rows.filter((r) => r.city === city).map((r) => r.district));
  }
  const cities = distinctSorted(rows.map((r) => r.city));
  return {
    cities,
    districtsByCity,
    cuisines: distinctSorted(rows.map((r) => r.cuisine_type)),
    cuisinesByKind: {
      restaurant: distinctSorted(rows.filter((r) => r.kind !== "attraction").map((r) => r.cuisine_type)),
      attraction: distinctSorted(rows.filter((r) => r.kind === "attraction").map((r) => r.cuisine_type)),
    },
    mrtStations: distinctSorted(rows.map((r) => r.nearest_mrt_station)),
    kindCounts: {
      all: rows.length,
      restaurant: rows.filter((r) => r.kind !== "attraction").length,
      attraction: rows.filter((r) => r.kind === "attraction").length,
    },
  };
}

export type RegionCount = { group: RegionGroup; count: number; cities: { city: string; count: number }[] };

/** 地區分類第一層：依資料動態計算；沒有填縣市的另外計數 */
export async function getRegionCounts(
  workspaceId: string,
): Promise<{ groups: RegionCount[]; unassigned: number }> {
  const rows = await getRestaurantFacets(workspaceId);
  const groups = new Map<RegionGroup, Map<string, number>>();
  let unassigned = 0;
  for (const r of rows) {
    const group = getRegionGroup(r.city);
    if (!group || !r.city) {
      unassigned++;
      continue;
    }
    const cities = groups.get(group) ?? new Map<string, number>();
    cities.set(r.city, (cities.get(r.city) ?? 0) + 1);
    groups.set(group, cities);
  }
  const order: RegionGroup[] = [...MAIN_CITIES, OTHER_CITIES_GROUP];
  return {
    groups: order.map((group) => {
      const cities = groups.get(group) ?? new Map();
      const cityList = [...cities.entries()]
        .map(([city, count]) => ({ city, count }))
        .sort((a, b) =>
          group === OTHER_CITIES_GROUP
            ? (OTHER_CITIES as readonly string[]).indexOf(a.city) - (OTHER_CITIES as readonly string[]).indexOf(b.city)
            : b.count - a.count,
        );
      return { group, count: cityList.reduce((s, c) => s + c.count, 0), cities: cityList };
    }),
    unassigned,
  };
}

/** 某縣市（或「其他縣市」群組）內各行政區的數量 */
export async function getDistrictCounts(
  workspaceId: string,
  group: RegionGroup,
): Promise<{ district: string | null; city: string; count: number }[]> {
  const rows = await getRestaurantFacets(workspaceId);
  const counts = new Map<string, { district: string | null; city: string; count: number }>();
  for (const r of rows) {
    if (!r.city || getRegionGroup(r.city) !== group) continue;
    const key = `${r.city}|${r.district ?? ""}`;
    const entry = counts.get(key) ?? { district: r.district, city: r.city, count: 0 };
    entry.count++;
    counts.set(key, entry);
  }
  return [...counts.values()].sort((a, b) => {
    if (!a.district) return 1;
    if (!b.district) return -1;
    return b.count - a.count;
  });
}

export type DuplicateCandidate = { id: string; name: string; district: string | null; reason: "source" | "name" };

/**
 * 重複收藏偵測：
 *  - 同一支影片／貼文（資料庫也有 unique 限制）
 *  - 同名（不分大小寫）且同行政區或未填行政區
 */
export async function findDuplicateRestaurants(
  workspaceId: string,
  input: {
    source?: { platform: string; key: string } | null;
    name?: string | null;
    district?: string | null;
    excludeId?: string;
  },
): Promise<DuplicateCandidate[]> {
  const supabase = await createClient();
  const out: DuplicateCandidate[] = [];

  if (input.source) {
    const { data } = await supabase
      .from("restaurants")
      .select("id, name, district")
      .eq("workspace_id", workspaceId)
      .eq("source_platform", input.source.platform)
      .eq("source_key", input.source.key)
      .limit(1);
    for (const r of data ?? []) {
      if (r.id !== input.excludeId) out.push({ ...r, reason: "source" });
    }
  }

  const name = input.name?.trim().toLowerCase();
  if (name) {
    const rows = await getRestaurantFacets(workspaceId);
    for (const r of rows) {
      if (r.id === input.excludeId || out.some((o) => o.id === r.id)) continue;
      if (r.name.trim().toLowerCase() !== name) continue;
      if (input.district && r.district && r.district !== input.district) continue;
      out.push({ id: r.id, name: r.name, district: r.district, reason: "name" });
    }
  }
  return out;
}

export async function getWorkspaceTags(workspaceId: string): Promise<TagRef[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tags")
    .select("id, name, color")
    .eq("workspace_id", workspaceId)
    .order("name");
  if (error) throw new Error(`讀取標籤失敗：${error.message}`);
  return data ?? [];
}
