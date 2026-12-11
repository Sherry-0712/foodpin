import "server-only";

import { createClient } from "@/lib/supabase/server";

export type DashboardStats = { total: number; want: number; visited: number };

/** 收藏統計：總數、想吃、吃過（含想再訪） */
export async function getDashboardStats(workspaceId: string): Promise<DashboardStats> {
  const supabase = await createClient();
  const base = () =>
    supabase.from("restaurants").select("id", { count: "exact", head: true }).eq("workspace_id", workspaceId);

  const [total, want, visited] = await Promise.all([
    base(),
    base().eq("status", "want_to_visit"),
    base().in("status", ["visited", "revisit"]),
  ]);
  const err = total.error ?? want.error ?? visited.error;
  if (err) throw new Error(`讀取統計失敗：${err.message}`);

  return { total: total.count ?? 0, want: want.count ?? 0, visited: visited.count ?? 0 };
}

export type RecentRestaurant = {
  id: string;
  name: string;
  kind: "restaurant" | "attraction";
  city: string | null;
  district: string | null;
  status: string;
  coverImagePath: string | null;
  sourceUrl: string | null;
  createdAt: string;
  creatorName: string | null;
};

export async function getRecentRestaurants(workspaceId: string, limit = 6): Promise<RecentRestaurant[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("restaurants")
    .select("id, kind, name, city, district, status, cover_image_path, source_url, created_at, creator:profiles!restaurants_created_by_fkey(display_name)")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(`讀取最近新增失敗：${error.message}`);
  return (data ?? []).map((r) => ({
    id: r.id,
    name: r.name,
    kind: r.kind === "attraction" ? "attraction" : "restaurant",
    city: r.city,
    district: r.district,
    status: r.status,
    coverImagePath: r.cover_image_path,
    sourceUrl: r.source_url,
    createdAt: r.created_at,
    creatorName: r.creator?.display_name ?? null,
  }));
}

export type ActivityItem = {
  id: string;
  kind: "restaurant_added" | "member_joined" | "visit_added";
  actorName: string;
  targetName?: string;
  targetId?: string;
  at: string;
};

/** 最近成員活動：新增收藏、加入空間、留下用餐紀錄（依時間合併） */
export async function getRecentActivity(workspaceId: string, limit = 8): Promise<ActivityItem[]> {
  const supabase = await createClient();
  const [restaurants, members, visits] = await Promise.all([
    supabase
      .from("restaurants")
      .select("id, name, created_at, creator:profiles!restaurants_created_by_fkey(display_name)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(limit),
    supabase
      .from("workspace_members")
      .select("id, joined_at, profile:profiles!workspace_members_user_id_fkey(display_name)")
      .eq("workspace_id", workspaceId)
      .order("joined_at", { ascending: false })
      .limit(limit),
    supabase
      .from("restaurant_visits")
      .select("id, created_at, restaurant_id, profile:profiles!restaurant_visits_user_id_fkey(display_name), restaurant:restaurants!restaurant_visits_restaurant_fk(name)")
      .eq("workspace_id", workspaceId)
      .order("created_at", { ascending: false })
      .limit(limit),
  ]);

  const items: ActivityItem[] = [
    ...(restaurants.data ?? []).map((r) => ({
      id: `r-${r.id}`,
      kind: "restaurant_added" as const,
      actorName: r.creator?.display_name ?? "某位成員",
      targetName: r.name,
      targetId: r.id,
      at: r.created_at,
    })),
    ...(members.data ?? []).map((m) => ({
      id: `m-${m.id}`,
      kind: "member_joined" as const,
      actorName: m.profile?.display_name ?? "新成員",
      at: m.joined_at,
    })),
    ...(visits.data ?? []).map((v) => ({
      id: `v-${v.id}`,
      kind: "visit_added" as const,
      actorName: v.profile?.display_name ?? "某位成員",
      targetName: v.restaurant?.name,
      targetId: v.restaurant_id,
      at: v.created_at,
    })),
  ];
  return items.sort((a, b) => b.at.localeCompare(a.at)).slice(0, limit);
}
