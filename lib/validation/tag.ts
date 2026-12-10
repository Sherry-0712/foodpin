import { z } from "zod";

/** 莫蘭迪色系的標籤顏色（白字可讀） */
export const TAG_COLORS = ["#5b8a86", "#6f9a8d", "#c47d5e", "#b8875a", "#8b7aa8", "#7d8fa8", "#a67b8a", "#857a6e"] as const;

export const tagSchema = z.object({
  name: z.string().trim().min(1, "請輸入標籤名稱").max(20, "標籤名稱最多 20 個字"),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "顏色格式不正確"),
});
