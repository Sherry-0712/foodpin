"use server";

import { revalidatePath } from "next/cache";

import { getDbErrorMessage } from "@/lib/database/errors";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { formText, uuidSchema } from "@/lib/validation/common";
import { roleSchema } from "@/lib/validation/workspace";

import { actionError, actionOk, type ActionState } from "./types";

export async function updateMemberRole(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const memberId = uuidSchema.safeParse(formText(formData, "memberId"));
  const role = roleSchema.safeParse(formText(formData, "role"));
  if (!workspaceId.success || !memberId.success) return actionError("成員不存在");
  if (!role.success) return actionError("角色不正確");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspace_members")
    .update({ role: role.data })
    .eq("id", memberId.data)
    .eq("workspace_id", workspaceId.data)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("只有擁有者可以變更角色");

  revalidatePath(routes.workspace(workspaceId.data), "layout");
  return actionOk("已更新角色");
}

export async function removeMember(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const memberId = uuidSchema.safeParse(formText(formData, "memberId"));
  if (!workspaceId.success || !memberId.success) return actionError("成員不存在");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspace_members")
    .delete()
    .eq("id", memberId.data)
    .eq("workspace_id", workspaceId.data)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("只有擁有者可以移除成員");

  revalidatePath(routes.workspace(workspaceId.data), "layout");
  return actionOk("已移除成員");
}
