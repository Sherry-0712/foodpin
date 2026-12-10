"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getAuthErrorMessage } from "@/lib/auth/errors";
import { getSiteOrigin } from "@/lib/auth/origin";
import { routes, safeRedirectPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsOf, formText } from "@/lib/validation/common";
import {
  forgotPasswordSchema,
  profileSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validation/auth";
import { getDbErrorMessage } from "@/lib/database/errors";

import { actionError, actionOk, type ActionState } from "./types";

export async function signIn(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signInSchema.safeParse({
    email: formText(formData, "email"),
    password: formText(formData, "password"),
  });
  if (!parsed.success) return actionError("請確認輸入內容", fieldErrorsOf(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return actionError(getAuthErrorMessage(error));

  redirect(safeRedirectPath(formText(formData, "next"), routes.home));
}

export async function signUp(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = signUpSchema.safeParse({
    displayName: formText(formData, "displayName"),
    email: formText(formData, "email"),
    password: formText(formData, "password"),
  });
  if (!parsed.success) return actionError("請確認輸入內容", fieldErrorsOf(parsed.error));

  const next = safeRedirectPath(formText(formData, "next"), routes.home);
  const origin = await getSiteOrigin();
  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("next", next);

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      data: { display_name: parsed.data.displayName },
      emailRedirectTo: callback.toString(),
    },
  });
  if (error) return actionError(getAuthErrorMessage(error));

  // 專案關閉 Email 驗證時會直接取得 Session
  if (data.session) redirect(next);

  // 為了不洩漏「這個 Email 是否已註冊」，兩種情況顯示相同訊息
  return actionOk(`驗證信已寄到 ${parsed.data.email}，請點擊信中的連結完成註冊。`);
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect(routes.login);
}

export async function requestPasswordReset(
  _prev: ActionState,
  formData: FormData,
): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formText(formData, "email") });
  if (!parsed.success) return actionError("請確認輸入內容", fieldErrorsOf(parsed.error));

  const origin = await getSiteOrigin();
  const callback = new URL("/auth/callback", origin);
  callback.searchParams.set("next", routes.resetPassword);

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: callback.toString(),
  });
  // 只有「次數過多」需要告知；其他情況一律顯示相同訊息，避免洩漏帳號是否存在
  if (error && (error.status === 429 || error.code?.includes("rate_limit"))) {
    return actionError(getAuthErrorMessage(error));
  }
  return actionOk("如果這個 Email 有註冊，你會在幾分鐘內收到重設密碼的信。");
}

export async function updatePassword(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    password: formText(formData, "password"),
    confirmPassword: formText(formData, "confirmPassword"),
  });
  if (!parsed.success) return actionError("請確認輸入內容", fieldErrorsOf(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return actionError(getAuthErrorMessage(error));

  redirect(routes.home);
}

export async function updateProfile(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = profileSchema.safeParse({ displayName: formText(formData, "displayName") });
  if (!parsed.success) return actionError("請確認輸入內容", fieldErrorsOf(parsed.error));

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return actionError("請先登入");

  const { data, error } = await supabase
    .from("profiles")
    .update({ display_name: parsed.data.displayName })
    .eq("id", userId)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("找不到個人資料");

  revalidatePath("/", "layout");
  return actionOk("已更新個人資料");
}
