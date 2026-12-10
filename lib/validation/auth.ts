import { z } from "zod";

const email = z
  .string()
  .trim()
  .min(1, "請輸入 Email")
  .pipe(z.email("Email 格式不正確"))
  .transform((v) => v.toLowerCase());

const password = z
  .string()
  .min(8, "密碼至少 8 個字元")
  .max(72, "密碼最多 72 個字元");

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "請輸入顯示名稱")
  .max(40, "顯示名稱最多 40 個字");

export const signInSchema = z.object({
  email,
  password: z.string().min(1, "請輸入密碼"),
});

export const signUpSchema = z.object({
  displayName: displayNameSchema,
  email,
  password,
});

export const forgotPasswordSchema = z.object({ email });

export const resetPasswordSchema = z
  .object({ password, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, {
    message: "兩次輸入的密碼不一致",
    path: ["confirmPassword"],
  });

export const profileSchema = z.object({ displayName: displayNameSchema });
