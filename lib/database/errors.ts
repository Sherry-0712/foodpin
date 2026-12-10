/**
 * 把資料庫錯誤轉成使用者看得懂的訊息。
 * 錯誤代碼與 supabase/migrations 中的 constraint、raise exception 對應。
 */

type DbError = { code?: string | null; message?: string | null; details?: string | null };

const CONSTRAINT_MESSAGES: Record<string, string> = {
  restaurants_workspace_source_unique: "這支影片／貼文已經收藏在這個空間了",
  restaurants_source_url_format: "連結格式不正確，請貼上 IG Reels、IG 貼文或 YouTube Shorts",
  restaurants_name_length: "餐廳名稱需要 1–100 個字",
  restaurants_coordinates_pair: "經度和緯度需要同時填寫",
  restaurants_latitude_range: "緯度需介於 -90 到 90",
  restaurants_longitude_range: "經度需介於 -180 到 180",
  restaurants_budget_range: "預算上限不能小於下限",
  restaurants_walking_minutes_range: "步行時間需介於 0–180 分鐘",
  restaurant_visits_rating_range: "評分需介於 0–5 分，以 0.5 為單位",
  restaurant_visits_date_not_future: "用餐日期不能是未來的日期",
  restaurant_visits_photos_array: "每筆紀錄最多 10 張照片",
  tags_workspace_name_unique: "已經有同名的標籤",
  tags_name_length: "標籤名稱需要 1–20 個字",
  workspaces_name_length: "空間名稱需要 1–50 個字",
  workspace_members_unique_user: "已經是這個空間的成員",
  workspace_invitations_expiry_window: "邀請有效期限最多 30 天",
  workspace_invitations_max_uses_range: "使用次數需介於 1–500 次",
  profiles_display_name_length: "顯示名稱需要 1–40 個字",
};

const RAISED_MESSAGES: Record<string, string> = {
  last_owner_required: "空間至少要有一位擁有者，請先指定其他擁有者",
  workspace_limit_reached: "每人最多建立 20 個收藏空間",
  not_authenticated: "請先登入",
};

export function getDbErrorMessage(error: DbError | null | undefined): string {
  if (!error) return "發生未知錯誤";
  const text = `${error.message ?? ""} ${error.details ?? ""}`;

  for (const [key, message] of Object.entries(RAISED_MESSAGES)) {
    if (text.includes(key)) return message;
  }
  for (const [constraint, message] of Object.entries(CONSTRAINT_MESSAGES)) {
    if (text.includes(constraint)) return message;
  }

  switch (error.code) {
    case "42501":
      return "你沒有權限執行這個動作";
    case "23505":
      return "資料重複了";
    case "23503":
      return "關聯的資料不存在，或不屬於這個空間";
    case "23514":
      return "資料格式不符合規定";
    case "PGRST116":
      return "找不到資料，或你沒有權限查看";
    default:
      return "操作失敗，請稍後再試";
  }
}

export function isDuplicateSourceError(error: DbError | null | undefined): boolean {
  return Boolean(
    error?.code === "23505" &&
      `${error.message ?? ""} ${error.details ?? ""}`.includes("restaurants_workspace_source_unique"),
  );
}

export const INVITATION_STATUS_MESSAGES = {
  valid: "邀請有效",
  joined: "已成功加入空間",
  already_member: "你已經是這個空間的成員",
  not_found: "找不到這個邀請碼，請確認是否輸入正確",
  inactive: "這個邀請已被停用",
  expired: "這個邀請已過期，請向朋友索取新的邀請",
  exhausted: "這個邀請的使用次數已滿",
  full: "這個空間的成員人數已達上限",
} as const;

export type InvitationStatus = keyof typeof INVITATION_STATUS_MESSAGES;
