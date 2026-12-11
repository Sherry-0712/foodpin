export const RESTAURANT_STATUSES = [
  "want_to_visit",
  "visited",
  "revisit",
  "rejected",
] as const;

export type RestaurantStatus = (typeof RESTAURANT_STATUSES)[number];

export const RESTAURANT_STATUS_META: Record<
  RestaurantStatus,
  { label: string; badge: "want" | "visited" | "revisit" | "rejected" }
> = {
  want_to_visit: { label: "想吃", badge: "want" },
  visited: { label: "吃過", badge: "visited" },
  revisit: { label: "想再訪", badge: "revisit" },
  rejected: { label: "不考慮", badge: "rejected" },
};

/** 收藏的種類：餐廳或景點（共用同一張資料表） */
export const PLACE_KINDS = ["restaurant", "attraction"] as const;
export type PlaceKind = (typeof PLACE_KINDS)[number];

export const PLACE_KIND_META: Record<
  PlaceKind,
  {
    label: string;
    typeLabel: string;
    typePlaceholder: string;
    costLabel: string;
    costHint: string;
    /** 造訪的說法：吃／去 */
    visitVerb: string;
    /** 紀錄的說法：用餐／造訪 */
    visitNoun: string;
  }
> = {
  restaurant: {
    label: "餐廳",
    typeLabel: "餐廳類型",
    typePlaceholder: "例如：拉麵",
    costLabel: "每人預算",
    costHint: "",
    visitVerb: "吃",
    visitNoun: "用餐",
  },
  attraction: {
    label: "景點",
    typeLabel: "景點類型",
    typePlaceholder: "例如：步道",
    costLabel: "門票／費用",
    costHint: "免費請填 0",
    visitVerb: "去",
    visitNoun: "造訪",
  },
};

/** 景點的狀態文字（資料庫的值與餐廳相同，只換說法） */
const ATTRACTION_STATUS_LABEL: Record<RestaurantStatus, string> = {
  want_to_visit: "想去",
  visited: "去過",
  revisit: "想再去",
  rejected: "不考慮",
};

export function statusLabel(status: RestaurantStatus, kind: PlaceKind = "restaurant"): string {
  return kind === "attraction" ? ATTRACTION_STATUS_LABEL[status] : RESTAURANT_STATUS_META[status].label;
}

export function isPlaceKind(value: unknown): value is PlaceKind {
  return typeof value === "string" && (PLACE_KINDS as readonly string[]).includes(value);
}

export const WORKSPACE_ROLES = ["owner", "admin", "member"] as const;
export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const WORKSPACE_ROLE_LABEL: Record<WorkspaceRole, string> = {
  owner: "擁有者",
  admin: "管理員",
  member: "成員",
};

export const CUISINE_SUGGESTIONS = [
  "早午餐", "咖啡廳", "甜點", "麵食", "小吃", "火鍋", "燒肉", "日式", "拉麵", "壽司",
  "韓式", "泰式", "越南", "義式", "美式", "台菜", "中式", "港式", "素食", "酒吧",
] as const;

export const ATTRACTION_TYPE_SUGGESTIONS = [
  "步道", "公園", "老街", "夜景", "博物館", "美術館", "展覽", "古蹟", "寺廟", "海邊",
  "溫泉", "親子", "動物園", "農場", "購物", "夜市", "觀景台", "主題樂園",
] as const;

export const VISIT_DURATION_SUGGESTIONS = ["1 小時內", "1–2 小時", "2–3 小時", "半天", "一天"] as const;

export const MRT_LINE_SUGGESTIONS = [
  "文湖線", "淡水信義線", "松山新店線", "中和新蘆線", "板南線", "環狀線", "機場捷運",
  "淡海輕軌", "安坑輕軌", "高雄捷運紅線", "高雄捷運橘線", "高雄環狀輕軌", "台中捷運綠線",
] as const;

/** 地圖標記顏色（與 globals.css 的 --status-* 一致） */
export const STATUS_MARKER_COLOR: Record<RestaurantStatus, string> = {
  want_to_visit: "#d4a35a",
  visited: "#6f9a8d",
  revisit: "#c47d5e",
  rejected: "#a39d94",
};
