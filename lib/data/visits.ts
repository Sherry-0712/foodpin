import "server-only";

import { resolveAvatarSrc } from "@/lib/constants/presets";
import type { PlaceKind } from "@/lib/constants/restaurant";
import { STORAGE_BUCKETS } from "@/lib/images/constants";
import { signPaths } from "@/lib/storage/server";
import { createClient } from "@/lib/supabase/server";
import { photoPathsOf } from "@/lib/validation/visit";

export { summarizeRatings, type RatingSummary } from "@/lib/visits/summary";

export type VisitPhoto = { path: string; url: string | null };

export type Visit = {
  id: string;
  restaurantId: string;
  userId: string;
  userName: string;
  userAvatarUrl: string | null;
  visitDate: string;
  rating: number | null;
  review: string | null;
  photos: VisitPhoto[];
  createdAt: string;
  updatedAt: string;
  restaurantName?: string;
  restaurantKind?: PlaceKind;
};

type VisitRow = {
  id: string;
  restaurant_id: string;
  user_id: string;
  visit_date: string;
  rating: number | null;
  review: string | null;
  photos: unknown;
  created_at: string;
  updated_at: string;
  profile: { display_name: string; avatar_path: string | null; avatar_preset: string | null } | null;
  restaurant?: { name: string; kind: string } | null;
};

const VISIT_COLUMNS =
  "id, restaurant_id, user_id, visit_date, rating, review, photos, created_at, updated_at, profile:profiles!restaurant_visits_user_id_fkey(display_name, avatar_path, avatar_preset)";

async function hydrate(rows: VisitRow[]): Promise<Visit[]> {
  const photoPaths = rows.flatMap((r) => photoPathsOf(r.photos));
  const [photoUrls, avatarUrls] = await Promise.all([
    signPaths(STORAGE_BUCKETS.media, photoPaths),
    signPaths(STORAGE_BUCKETS.avatars, rows.map((r) => r.profile?.avatar_path)),
  ]);
  return rows.map((r) => ({
    id: r.id,
    restaurantId: r.restaurant_id,
    userId: r.user_id,
    userName: r.profile?.display_name ?? "成員",
    userAvatarUrl: resolveAvatarSrc(avatarUrls.get(r.profile?.avatar_path ?? ""), r.profile?.avatar_preset, r.user_id),
    visitDate: r.visit_date,
    rating: r.rating === null ? null : Number(r.rating),
    review: r.review,
    photos: photoPathsOf(r.photos).map((path) => ({ path, url: photoUrls.get(path) ?? null })),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    restaurantName: r.restaurant?.name,
    restaurantKind: r.restaurant?.kind === "attraction" ? "attraction" : "restaurant",
  }));
}

/** 一間餐廳所有成員的用餐紀錄（新到舊） */
export async function getRestaurantVisits(workspaceId: string, restaurantId: string): Promise<Visit[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("restaurant_visits")
    .select(VISIT_COLUMNS)
    .eq("workspace_id", workspaceId)
    .eq("restaurant_id", restaurantId)
    .order("visit_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(`讀取用餐紀錄失敗：${error.message}`);
  return hydrate((data ?? []) as unknown as VisitRow[]);
}

export const WORKSPACE_VISITS_LIMIT = 100;

/** 空間內的用餐紀錄（可只看某位成員） */
export async function getWorkspaceVisits(
  workspaceId: string,
  options: { userId?: string } = {},
): Promise<Visit[]> {
  const supabase = await createClient();
  let query = supabase
    .from("restaurant_visits")
    .select(`${VISIT_COLUMNS}, restaurant:restaurants!restaurant_visits_restaurant_fk(name, kind)`)
    .eq("workspace_id", workspaceId);
  if (options.userId) query = query.eq("user_id", options.userId);
  const { data, error } = await query
    .order("visit_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(WORKSPACE_VISITS_LIMIT);
  if (error) throw new Error(`讀取用餐紀錄失敗：${error.message}`);
  return hydrate((data ?? []) as unknown as VisitRow[]);
}

