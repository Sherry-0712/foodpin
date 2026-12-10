import "server-only";

import { notFound } from "next/navigation";

import { getWorkspaceContext, type WorkspaceContext } from "@/lib/data/workspaces";
import { isSupabaseConfigured } from "@/lib/env";

import { PREVIEW_WORKSPACE_ID } from "./shell";

export type PageWorkspace =
  | ({ preview: false } & WorkspaceContext)
  | { preview: true; workspace: { id: string; name: string }; role: "owner"; userId: null };

/**
 * 頁面取得空間與角色。Layout 已確認過成員身份，這裡因 React cache 不會重複查詢。
 * 角色只用來決定顯示哪些按鈕；實際權限一律由資料庫 RLS 判斷。
 */
export async function requireWorkspace(workspaceId: string): Promise<PageWorkspace> {
  if (!isSupabaseConfigured && workspaceId === PREVIEW_WORKSPACE_ID) {
    return { preview: true, workspace: { id: PREVIEW_WORKSPACE_ID, name: "預覽空間" }, role: "owner", userId: null };
  }
  const ctx = await getWorkspaceContext(workspaceId);
  if (!ctx) notFound();
  return { preview: false, ...ctx };
}
