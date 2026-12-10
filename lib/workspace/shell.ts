import "server-only";

import type { ShellUser, ShellWorkspace } from "@/components/layout/types";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** 預覽模式專用的 Workspace ID（未設定 Supabase 時使用） */
export const PREVIEW_WORKSPACE_ID = "preview";

export function isValidWorkspaceId(id: string): boolean {
  return UUID_RE.test(id);
}

export type ShellData = {
  workspace: ShellWorkspace;
  workspaces: ShellWorkspace[];
  user: ShellUser;
};

/**
 * 預覽模式的外框資料：只有版面需要的名稱，不包含任何餐廳或統計假資料。
 * Phase 3 會新增 getShellData()，改為透過 Supabase（受 RLS 保護）讀取
 * 使用者已加入的 Workspace 與個人資料，非成員一律回傳 404。
 */
export function getPreviewShellData(): ShellData {
  const workspace = { id: PREVIEW_WORKSPACE_ID, name: "預覽空間" };
  return {
    workspace,
    workspaces: [workspace],
    user: { displayName: "預覽使用者", email: null, avatarUrl: null, isPreview: true },
  };
}
