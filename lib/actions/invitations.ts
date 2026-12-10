"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { getDbErrorMessage, INVITATION_STATUS_MESSAGES, type InvitationStatus } from "@/lib/database/errors";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";
import { formText, uuidSchema } from "@/lib/validation/common";
import { invitationSchema, inviteCodeSchema } from "@/lib/validation/workspace";

import { actionError, actionOk, type ActionState } from "./types";

export async function createInvitation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const parsed = invitationSchema.safeParse({
    expiresInDays: formText(formData, "expiresInDays"),
    maxUses: formText(formData, "maxUses"),
  });
  if (!workspaceId.success) return actionError("空間不存在");
  if (!parsed.success) return actionError(parsed.error.issues[0]?.message ?? "設定不正確");

  const expiresAt = new Date(Date.now() + parsed.data.expiresInDays * 86_400_000);
  // 資料庫限制最長 30 天（以建立時間計），扣掉一分鐘避免時鐘誤差
  if (parsed.data.expiresInDays === 30) expiresAt.setMinutes(expiresAt.getMinutes() - 1);

  const supabase = await createClient();
  const { error } = await supabase.from("workspace_invitations").insert({
    workspace_id: workspaceId.data,
    expires_at: expiresAt.toISOString(),
    max_uses: parsed.data.maxUses,
  });
  if (error) {
    return actionError(
      error.code === "42501" ? "只有擁有者與管理員可以建立邀請" : getDbErrorMessage(error),
    );
  }

  revalidatePath(routes.members(workspaceId.data));
  return actionOk("已建立邀請，可以複製連結傳給朋友");
}

export async function setInvitationActive(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const invitationId = uuidSchema.safeParse(formText(formData, "invitationId"));
  const active = formText(formData, "active") === "true";
  if (!workspaceId.success || !invitationId.success) return actionError("邀請不存在");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspace_invitations")
    .update({ is_active: active })
    .eq("id", invitationId.data)
    .eq("workspace_id", workspaceId.data)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("只有擁有者與管理員可以管理邀請");

  revalidatePath(routes.members(workspaceId.data));
  return actionOk(active ? "已重新啟用邀請" : "已停用邀請");
}

export async function deleteInvitation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const invitationId = uuidSchema.safeParse(formText(formData, "invitationId"));
  if (!workspaceId.success || !invitationId.success) return actionError("邀請不存在");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspace_invitations")
    .delete()
    .eq("id", invitationId.data)
    .eq("workspace_id", workspaceId.data)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("只有擁有者與管理員可以管理邀請");

  revalidatePath(routes.members(workspaceId.data));
  return actionOk("已刪除邀請");
}

/** 使用邀請碼加入：所有檢查都在資料庫的 accept_invitation 內完成 */
export async function acceptInvitation(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const code = inviteCodeSchema.safeParse(formText(formData, "code"));
  if (!code.success) return actionError(INVITATION_STATUS_MESSAGES.not_found);

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("accept_invitation", { p_code: code.data });
  if (error) return actionError(getDbErrorMessage(error));

  const result = data?.[0];
  const status = (result?.status ?? "not_found") as InvitationStatus;
  if ((status === "joined" || status === "already_member") && result?.workspace_id) {
    revalidatePath(routes.workspaces);
    redirect(routes.workspace(result.workspace_id));
  }
  return actionError(INVITATION_STATUS_MESSAGES[status] ?? INVITATION_STATUS_MESSAGES.not_found);
}
