import "server-only";

import { cache } from "react";

import type { WorkspaceRole } from "@/lib/constants/restaurant";
import { resolveAvatarSrc } from "@/lib/constants/presets";
import { STORAGE_BUCKETS } from "@/lib/images/constants";
import { signPaths } from "@/lib/storage/server";
import { createClient } from "@/lib/supabase/server";

import { getCurrentUser } from "./session";

export type WorkspaceSummary = {
  id: string;
  name: string;
  description: string | null;
  coverImagePath: string | null;
  coverPreset: string | null;
  role: WorkspaceRole;
  memberCount: number;
  restaurantCount: number;
  joinedAt: string;
};

/** 目前使用者加入的所有空間（含成員數、餐廳數），依加入時間排序 */
export const getMyWorkspaces = cache(async (): Promise<WorkspaceSummary[]> => {
  const user = await getCurrentUser();
  if (!user) return [];
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("workspace_members")
    .select(
      "role, joined_at, workspace:workspaces!inner(id, name, description, cover_image_path, cover_preset, members:workspace_members(count), restaurants(count))",
    )
    .eq("user_id", user.id)
    .order("joined_at", { ascending: true });

  if (error) throw new Error(`讀取收藏空間失敗：${error.message}`);

  return (data ?? []).map((row) => ({
    id: row.workspace.id,
    name: row.workspace.name,
    description: row.workspace.description,
    coverImagePath: row.workspace.cover_image_path,
    coverPreset: row.workspace.cover_preset,
    role: row.role as WorkspaceRole,
    memberCount: row.workspace.members[0]?.count ?? 0,
    restaurantCount: row.workspace.restaurants[0]?.count ?? 0,
    joinedAt: row.joined_at,
  }));
});

export type WorkspaceContext = {
  workspace: {
    id: string;
    name: string;
    description: string | null;
    coverImagePath: string | null;
    coverPreset: string | null;
    maxMembers: number;
    createdAt: string;
  };
  role: WorkspaceRole;
  userId: string;
};

/**
 * 讀取空間與目前使用者的角色。
 * 不是成員時回傳 null（RLS 也會讓非成員讀不到空間），呼叫端應回傳 404。
 */
export const getWorkspaceContext = cache(
  async (workspaceId: string): Promise<WorkspaceContext | null> => {
    const user = await getCurrentUser();
    if (!user) return null;
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("workspace_members")
      .select("role, workspace:workspaces!inner(id, name, description, cover_image_path, cover_preset, max_members, created_at)")
      .eq("workspace_id", workspaceId)
      .eq("user_id", user.id)
      .maybeSingle();

    if (error) throw new Error(`讀取收藏空間失敗：${error.message}`);
    if (!data) return null;

    return {
      workspace: {
        id: data.workspace.id,
        name: data.workspace.name,
        description: data.workspace.description,
        coverImagePath: data.workspace.cover_image_path,
        coverPreset: data.workspace.cover_preset,
        maxMembers: data.workspace.max_members,
        createdAt: data.workspace.created_at,
      },
      role: data.role as WorkspaceRole,
      userId: user.id,
    };
  },
);

export type WorkspaceMember = {
  id: string;
  userId: string;
  role: WorkspaceRole;
  joinedAt: string;
  displayName: string;
  avatarPath: string | null;
  /** 顯示用頭像（上傳照片 → 預設頭像 → 自動分配） */
  avatarUrl: string;
};

const ROLE_ORDER: Record<WorkspaceRole, number> = { owner: 0, admin: 1, member: 2 };

export const getWorkspaceMembers = cache(async function getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspace_members")
    .select("id, user_id, role, joined_at, profile:profiles!workspace_members_user_id_fkey(display_name, avatar_path, avatar_preset)")
    .eq("workspace_id", workspaceId)
    .order("joined_at", { ascending: true });

  if (error) throw new Error(`讀取成員失敗：${error.message}`);

  const avatars = await signPaths(STORAGE_BUCKETS.avatars, (data ?? []).map((m) => m.profile?.avatar_path));
  return (data ?? [])
    .map((m) => ({
      id: m.id,
      userId: m.user_id,
      role: m.role as WorkspaceRole,
      joinedAt: m.joined_at,
      displayName: m.profile?.display_name ?? "成員",
      avatarPath: m.profile?.avatar_path ?? null,
      avatarUrl: resolveAvatarSrc(avatars.get(m.profile?.avatar_path ?? ""), m.profile?.avatar_preset, m.user_id),
    }))
    .sort((a, b) => ROLE_ORDER[a.role] - ROLE_ORDER[b.role]);
});

export type WorkspaceInvitation = {
  id: string;
  code: string;
  expiresAt: string;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
  createdAt: string;
  createdByName: string | null;
};

/** 只有擁有者與管理員讀得到（RLS），其他角色會拿到空陣列 */
export async function getWorkspaceInvitations(workspaceId: string): Promise<WorkspaceInvitation[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("workspace_invitations")
    .select("id, invite_code, expires_at, max_uses, used_count, is_active, created_at, creator:profiles!workspace_invitations_created_by_fkey(display_name)")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) throw new Error(`讀取邀請失敗：${error.message}`);

  return (data ?? []).map((i) => ({
    id: i.id,
    code: i.invite_code,
    expiresAt: i.expires_at,
    maxUses: i.max_uses,
    usedCount: i.used_count,
    isActive: i.is_active,
    createdAt: i.created_at,
    createdByName: i.creator?.display_name ?? null,
  }));
}

/** 邀請目前的狀態（供畫面顯示） */
export function getInvitationState(inv: Pick<WorkspaceInvitation, "isActive" | "expiresAt" | "maxUses" | "usedCount">, now = new Date()) {
  if (!inv.isActive) return "inactive" as const;
  if (new Date(inv.expiresAt) <= now) return "expired" as const;
  if (inv.maxUses !== null && inv.usedCount >= inv.maxUses) return "exhausted" as const;
  return "active" as const;
}
