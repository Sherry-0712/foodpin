import { z } from "zod";

export const workspaceSchema = z.object({
  name: z.string().trim().min(1, "請輸入空間名稱").max(50, "空間名稱最多 50 個字"),
  description: z
    .string()
    .trim()
    .max(500, "描述最多 500 個字")
    .transform((v) => (v === "" ? null : v)),
});

export const roleSchema = z.enum(["owner", "admin", "member"], { message: "角色不正確" });

/** 邀請有效期限（天）與使用次數的選項 */
export const INVITE_EXPIRY_OPTIONS = [1, 3, 7, 30] as const;
export const INVITE_MAX_USES_OPTIONS = ["1", "5", "10", "unlimited"] as const;

export const invitationSchema = z.object({
  expiresInDays: z.coerce
    .number()
    .refine((v) => (INVITE_EXPIRY_OPTIONS as readonly number[]).includes(v), "有效期限不正確"),
  maxUses: z
    .enum(INVITE_MAX_USES_OPTIONS, { message: "使用次數不正確" })
    .transform((v) => (v === "unlimited" ? null : Number(v))),
});

/** 邀請碼：去除空白、轉大寫，只接受資料庫產生的字元 */
export const inviteCodeSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z2-9]{8,16}$/, "邀請碼格式不正確");

/** 從使用者貼上的內容取出邀請碼：可以是邀請碼本身或完整邀請連結 */
export function extractInviteCode(input: string): string | null {
  const trimmed = input.trim();
  const fromUrl = trimmed.match(/\/invite\/([A-Za-z0-9]+)/);
  const candidate = fromUrl ? fromUrl[1] : trimmed;
  const parsed = inviteCodeSchema.safeParse(candidate);
  return parsed.success ? parsed.data : null;
}
