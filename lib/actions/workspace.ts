"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { isCoverPreset } from "@/lib/constants/presets";
import { getDbErrorMessage } from "@/lib/database/errors";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsOf, formText, uuidSchema } from "@/lib/validation/common";
import { workspaceSchema } from "@/lib/validation/workspace";

import { actionError, actionOk, type ActionState } from "./types";

/**
 * 所有權限判斷都由資料庫 RLS 執行；這裡只做輸入驗證與錯誤轉換。
 * UPDATE / DELETE 被 RLS 擋下時不會報錯而是影響 0 列，
 * 所以一律加上 .select() 確認確實有資料被修改。
 */

export async function createWorkspace(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = workspaceSchema.safeParse({
    name: formText(formData, "name"),
    description: formText(formData, "description"),
  });
  if (!parsed.success) return actionError("請確認輸入內容", fieldErrorsOf(parsed.error));

  const supabase = await createClient();
  const { data: workspaceId, error } = await supabase.rpc("create_workspace", {
    p_name: parsed.data.name,
    p_description: parsed.data.description ?? undefined,
  });
  if (error || !workspaceId) return actionError(getDbErrorMessage(error));

  // 建立時選的預設封面；失敗不影響建立，之後可以在設定頁更換
  const coverPreset = formText(formData, "coverPreset");
  if (isCoverPreset(coverPreset)) {
    await supabase.from("workspaces").update({ cover_preset: coverPreset }).eq("id", workspaceId);
  }

  revalidatePath(routes.workspaces);
  redirect(routes.workspace(workspaceId));
}

export async function updateWorkspace(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const id = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const parsed = workspaceSchema.safeParse({
    name: formText(formData, "name"),
    description: formText(formData, "description"),
  });
  if (!id.success) return actionError("空間不存在");
  if (!parsed.success) return actionError("請確認輸入內容", fieldErrorsOf(parsed.error));

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspaces")
    .update({ name: parsed.data.name, description: parsed.data.description })
    .eq("id", id.data)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("只有擁有者可以修改空間資料");

  revalidatePath(routes.workspace(id.data), "layout");
  revalidatePath(routes.workspaces);
  return actionOk("已儲存空間設定");
}

export async function deleteWorkspace(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const id = uuidSchema.safeParse(formText(formData, "workspaceId"));
  if (!id.success) return actionError("空間不存在");

  const supabase = await createClient();
  const { data: ws } = await supabase.from("workspaces").select("name").eq("id", id.data).maybeSingle();
  if (!ws) return actionError("空間不存在或你沒有權限");
  if (formText(formData, "confirmName").trim() !== ws.name) {
    return actionError("請輸入完整的空間名稱以確認刪除", { confirmName: ["空間名稱不符"] });
  }

  const { data, error } = await supabase.from("workspaces").delete().eq("id", id.data).select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("只有擁有者可以刪除空間");

  revalidatePath(routes.workspaces);
  redirect(routes.workspaces);
}

export async function leaveWorkspace(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const id = uuidSchema.safeParse(formText(formData, "workspaceId"));
  if (!id.success) return actionError("空間不存在");

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return actionError("請先登入");

  const { data, error } = await supabase
    .from("workspace_members")
    .delete()
    .eq("workspace_id", id.data)
    .eq("user_id", userId)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("你不是這個空間的成員");

  revalidatePath(routes.workspaces);
  redirect(routes.workspaces);
}
