/**
 * 餐廳篩選條件：存在網址參數中，收藏列表與美食地圖共用同一套規則，
 * 因此兩者永遠顯示相同的資料。
 */
import { PLACE_KINDS, RESTAURANT_STATUSES, type PlaceKind, type RestaurantStatus } from "@/lib/constants/restaurant";

export const SORT_OPTIONS = {
  newest: "最新收藏",
  oldest: "最早收藏",
  name: "名稱",
  budget_low: "預算低到高",
  budget_high: "預算高到低",
} as const;
export type SortOption = keyof typeof SORT_OPTIONS;

export const BUDGET_OPTIONS = {
  "200": "200 元以內",
  "500": "500 元以內",
  "1000": "1000 元以內",
  "1000+": "1000 元以上",
} as const;
export type BudgetOption = keyof typeof BUDGET_OPTIONS;

export const VISITED_OPTIONS = { no: "尚未造訪", yes: "已造訪" } as const;
export type VisitedOption = keyof typeof VISITED_OPTIONS;

export type RestaurantFilters = {
  /** 分頁：只看餐廳或只看景點（未指定＝全部） */
  kind?: PlaceKind;
  q?: string;
  /** 縣市名稱，或「其他縣市」 */
  city?: string;
  district?: string;
  cuisine?: string;
  mrt?: string;
  budget?: BudgetOption;
  status?: RestaurantStatus;
  visited?: VisitedOption;
  tag?: string;
  creator?: string;
  sort: SortOption;
};

export type ViewMode = "grid" | "list";

type Params = Record<string, string | string[] | undefined>;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function first(v: string | string[] | undefined): string | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  const t = s?.trim();
  return t ? t.slice(0, 50) : undefined;
}

function oneOf<T extends string>(value: string | undefined, options: readonly T[]): T | undefined {
  return value && (options as readonly string[]).includes(value) ? (value as T) : undefined;
}

export function parseFilters(params: Params): RestaurantFilters {
  const tag = first(params.tag);
  const creator = first(params.creator);
  return {
    kind: oneOf(first(params.kind), PLACE_KINDS),
    q: first(params.q),
    city: first(params.city)?.replace(/臺/g, "台"),
    district: first(params.district)?.replace(/臺/g, "台"),
    cuisine: first(params.cuisine),
    mrt: first(params.mrt),
    budget: oneOf(first(params.budget), Object.keys(BUDGET_OPTIONS) as BudgetOption[]),
    status: oneOf(first(params.status), RESTAURANT_STATUSES),
    visited: oneOf(first(params.visited), Object.keys(VISITED_OPTIONS) as VisitedOption[]),
    tag: tag && UUID_RE.test(tag) ? tag : undefined,
    creator: creator && UUID_RE.test(creator) ? creator : undefined,
    sort: oneOf(first(params.sort), Object.keys(SORT_OPTIONS) as SortOption[]) ?? "newest",
  };
}

export function parseView(params: Params): ViewMode {
  return first(params.view) === "list" ? "list" : "grid";
}

/** 轉回網址參數（省略預設值），供連結與切換頁面時保留篩選 */
export function filtersToSearchParams(
  filters: Partial<RestaurantFilters>,
  extra?: Record<string, string | undefined>,
): URLSearchParams {
  const sp = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (!value) continue;
    if (key === "sort" && value === "newest") continue;
    sp.set(key, String(value));
  }
  for (const [key, value] of Object.entries(extra ?? {})) {
    if (value) sp.set(key, value);
  }
  return sp;
}

export function activeFilterCount(filters: RestaurantFilters): number {
  const keys: (keyof RestaurantFilters)[] = [
    "city", "district", "cuisine", "mrt", "budget", "status", "visited", "tag", "creator",
  ];
  return keys.filter((k) => Boolean(filters[k])).length;
}

/**
 * 把搜尋字串轉成 PostgREST or() 可安全使用的 ilike 樣式。
 * 移除會破壞語法的字元（, ( ) * % \ "），避免注入額外條件。
 */
export function toIlikePattern(q: string): string | null {
  const cleaned = q.replace(/[,()*%\\"':]/g, " ").replace(/\s+/g, " ").trim();
  return cleaned ? `*${cleaned}*` : null;
}
