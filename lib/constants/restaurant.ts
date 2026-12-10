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
