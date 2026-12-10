import { z } from "zod";

/** 從 FormData 取出字串欄位（不存在時為空字串） */
export function formText(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

/** 把 zod 錯誤轉成 { 欄位: [訊息] } */
export function fieldErrorsOf(error: z.ZodError): Record<string, string[]> {
  const out: Record<string, string[]> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    (out[key] ??= []).push(issue.message);
  }
  return out;
}

export const uuidSchema = z.uuid({ message: "ID 格式不正確" });
