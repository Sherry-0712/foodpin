import { z } from "zod";

import { isPathUnder } from "@/lib/images/constants";

export const MAX_VISIT_PHOTOS = 10;

/** 台北時間的今天（YYYY-MM-DD） */
export function todayInTaipei(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Taipei" }).format(now);
}

export const visitSchema = z.object({
  visitDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "請選擇用餐日期")
    .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), "日期不正確")
    .refine((v) => v >= "2000-01-01", "日期不正確")
    .refine((v) => v <= todayInTaipei(), "用餐日期不能是未來的日期"),
  rating: z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === "") return null;
      const n = Number(v);
      if (!Number.isFinite(n) || n < 0 || n > 5 || n * 2 !== Math.floor(n * 2)) {
        ctx.addIssue({ code: "custom", message: "評分需介於 0–5 分，以 0.5 為單位" });
        return z.NEVER;
      }
      return n;
    }),
  review: z
    .string()
    .trim()
    .max(2000, "心得最多 2000 個字")
    .transform((v) => (v === "" ? null : v)),
  photos: z.array(z.string()).max(MAX_VISIT_PHOTOS, `每筆紀錄最多 ${MAX_VISIT_PHOTOS} 張照片`),
});

export type VisitFormValues = z.infer<typeof visitSchema>;

export function readVisitForm(formData: FormData) {
  const text = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : "";
  };
  return visitSchema.safeParse({
    visitDate: text("visitDate"),
    rating: text("rating"),
    review: text("review"),
    photos: formData.getAll("photos").filter((v): v is string => typeof v === "string" && v !== ""),
  });
}

/** 照片必須位於「自己的」用餐照片資料夾 */
export function photosBelongTo(photos: string[], prefix: string): boolean {
  return photos.every((p) => isPathUnder(p, prefix));
}

/** 從 jsonb 欄位安全地取出照片路徑陣列 */
export function photoPathsOf(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === "string") : [];
}
