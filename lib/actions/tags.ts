"use server";

import { revalidatePath } from "next/cache";

import { getDbErrorMessage } from "@/lib/database/errors";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsOf, formText, uuidSchema } from "@/lib/validation/common";
import { tagSchema } from "@/lib/validation/tag";

import { actionError, actionOk, type ActionState } from "./types";

const PERMISSION_MESSAGE = "只有擁有者與管理員可以管理標籤";

export async function createTag(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const parsed = tagSchema.safeParse({ name: formText(formData, "name"), color: formText(formData, "color") });
  if (!workspaceId.success) return actionError("空間不存在");
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "請確認輸入內容", fieldErrorsOf(parsed.error));

  const supabase = await createClient();
  const { error } = await supabase.from("tags").insert({ workspace_id: workspaceId.data, ...parsed.data });
  if (error) return actionError(error.code === "42501" ? PERMISSION_MESSAGE : getDbErrorMessage(error));

  revalidatePath(routes.workspace(workspaceId.data), "layout");
  return actionOk(`已新增標籤「${parsed.data.name}」`);
}

export async function updateTag(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const tagId = uuidSchema.safeParse(formText(formData, "tagId"));
  const parsed = tagSchema.safeParse({ name: formText(formData, "name"), color: formText(formData, "color") });
  if (!workspaceId.success || !tagId.success) return actionError("標籤不存在");
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "請確認輸入內容");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tags")
    .update(parsed.data)
    .eq("id", tagId.data)
    .eq("workspace_id", workspaceId.data)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError(PERMISSION_MESSAGE);

  revalidatePath(routes.workspace(workspaceId.data), "layout");
  return actionOk("已更新標籤");
}

export async function deleteTag(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const tagId = uuidSchema.safeParse(formText(formData, "tagId"));
  if (!workspaceId.success || !tagId.success) return actionError("標籤不存在");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tags")
    .delete()
    .eq("id", tagId.data)
    .eq("workspace_id", workspaceId.data)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError(PERMISSION_MESSAGE);

  revalidatePath(routes.workspace(workspaceId.data), "layout");
  return actionOk("已刪除標籤");
}
