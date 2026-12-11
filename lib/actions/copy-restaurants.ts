"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { getDbErrorMessage, isDuplicateSourceError } from "@/lib/database/errors";
import { STORAGE_BUCKETS, storagePaths } from "@/lib/images/constants";
import { planCopies, type CopySource } from "@/lib/restaurants/copy-plan";
import { routes } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";

const MAX_RESTAURANTS = 100;
const MAX_TARGETS = 10;

const inputSchema = z.object({
  sourceWorkspaceId: z.uuid(),
  restaurantIds: z.array(z.uuid()).min(1, "請選擇要複製的餐廳").max(MAX_RESTAURANTS, `一次最多複製 ${MAX_RESTAURANTS} 間`),
  targetWorkspaceIds: z.array(z.uuid()).min(1, "請選擇要複製到哪個空間").max(MAX_TARGETS),
});

export type CopyResultItem = {
  targetWorkspaceId: string;
  targetWorkspaceName: string;
  name: string;
  /** 複製後（或略過時既有）的餐廳 ID */
  restaurantId: string | null;
  status: "copied" | "skipped" | "failed";
  reason?: string;
  photoCopied?: boolean;
};

export type CopyResult =
  | { ok: true; items: CopyResultItem[] }
  | { ok: false; message: string };

type SourceRow = {
  id: string;
  name: string;
  source_url: string | null;
  source_platform: string | null;
  source_key: string | null;
  cover_image_path: string | null;
  city: string | null;
  district: string | null;
  address: string | null;
  latitude: number | null;
  longitude: number | null;
  google_maps_url: string | null;
  nearest_mrt_station: string | null;
  mrt_line: string | null;
  walking_minutes: number | null;
  cuisine_type: string | null;
  budget_min: number | null;
  budget_max: number | null;
  kind: string;
  visit_duration: string | null;
  opening_hours: string | null;
  description: string | null;
  shared_notes: string | null;
  status: string;
  restaurant_tags: { tag: { name: string } | null }[];
};

/**
 * 把餐廳複製到其他空間（使用者必須同時是來源與目標空間的成員，由 RLS 判斷）。
 * 複製：基本資料、照片（另存一份）、共同備註、收藏狀態、同名標籤。
 * 不複製：任何人的用餐紀錄（屬於原空間成員的私人內容）。
 */
export async function copyRestaurants(input: {
  sourceWorkspaceId: string;
  restaurantIds: string[];
  targetWorkspaceIds: string[];
}): Promise<CopyResult> {
  const parsed = inputSchema.safeParse(input);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message ?? "輸入不正確" };
  const { sourceWorkspaceId, restaurantIds } = parsed.data;
  const targetIds = [...new Set(parsed.data.targetWorkspaceIds)].filter((id) => id !== sourceWorkspaceId);
  if (!targetIds.length) return { ok: false, message: "請選擇其他空間" };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, message: "請先登入" };

  // 目標空間：只能是自己加入的空間
  const { data: memberships, error: mErr } = await supabase
    .from("workspace_members")
    .select("workspace_id, workspace:workspaces!inner(name)")
    .eq("user_id", userId)
    .in("workspace_id", targetIds);
  if (mErr) return { ok: false, message: getDbErrorMessage(mErr) };
  const targets = (memberships ?? []).map((m) => ({ id: m.workspace_id, name: m.workspace.name }));
  if (targets.length !== targetIds.length) return { ok: false, message: "你不是其中某些目標空間的成員" };

  // 來源餐廳（RLS：必須是來源空間的成員）
  const { data: rows, error: sErr } = await supabase
    .from("restaurants")
    .select(
      "id, name, source_url, source_platform, source_key, cover_image_path, city, district, address, latitude, longitude, google_maps_url, nearest_mrt_station, mrt_line, walking_minutes, cuisine_type, budget_min, budget_max, kind, visit_duration, opening_hours, description, shared_notes, status, restaurant_tags(tag:tags(name))",
    )
    .eq("workspace_id", sourceWorkspaceId)
    .in("id", restaurantIds);
  if (sErr) return { ok: false, message: getDbErrorMessage(sErr) };
  const sources = (rows ?? []) as unknown as SourceRow[];
  if (!sources.length) return { ok: false, message: "找不到要複製的餐廳" };
  // 保持使用者選取的順序
  sources.sort((a, b) => restaurantIds.indexOf(a.id) - restaurantIds.indexOf(b.id));
  const byId = new Map(sources.map((s) => [s.id, s]));

  const items: CopyResultItem[] = [];

  for (const target of targets) {
    const [{ data: existing }, { data: tags }] = await Promise.all([
      supabase
        .from("restaurants")
        .select("id, name, district, source_platform, source_key")
        .eq("workspace_id", target.id)
        .limit(5000),
      supabase.from("tags").select("id, name").eq("workspace_id", target.id),
    ]);

    const plan = planCopies(
      sources.map<CopySource>((s) => ({
        id: s.id,
        name: s.name,
        district: s.district,
        sourcePlatform: s.source_platform,
        sourceKey: s.source_key,
        tagNames: s.restaurant_tags.map((t) => t.tag?.name).filter((n): n is string => Boolean(n)),
      })),
      (existing ?? []).map((e) => ({
        id: e.id,
        name: e.name,
        district: e.district,
        sourcePlatform: e.source_platform,
        sourceKey: e.source_key,
      })),
      tags ?? [],
    );

    for (const decision of plan) {
      const src = byId.get(decision.source.id)!;
      const base = { targetWorkspaceId: target.id, targetWorkspaceName: target.name, name: src.name };

      if (decision.action === "skip") {
        items.push({
          ...base,
          restaurantId: decision.existingId,
          status: "skipped",
          reason: decision.reason === "source" ? "已收藏同一支影片／貼文" : "已有同名同區的餐廳",
        });
        continue;
      }

      // 照片另存一份到目標空間（兩邊之後各自更換、刪除都互不影響）
      let coverPath: string | null = null;
      if (src.cover_image_path) {
        const ext = src.cover_image_path.split(".").pop() ?? "webp";
        const dest = `${storagePaths.restaurantCover(target.id)}${crypto.randomUUID()}.${ext}`;
        const { error: cErr } = await supabase.storage.from(STORAGE_BUCKETS.media).copy(src.cover_image_path, dest);
        if (!cErr) coverPath = dest;
        else console.warn(`[copy] 照片複製失敗：${cErr.message}`);
      }

      const { data: inserted, error: iErr } = await supabase
        .from("restaurants")
        .insert({
          workspace_id: target.id,
          name: src.name,
          source_url: src.source_url,
          cover_image_path: coverPath,
          city: src.city,
          district: src.district,
          address: src.address,
          latitude: src.latitude,
          longitude: src.longitude,
          google_maps_url: src.google_maps_url,
          nearest_mrt_station: src.nearest_mrt_station,
          mrt_line: src.mrt_line,
          walking_minutes: src.walking_minutes,
          cuisine_type: src.cuisine_type,
          budget_min: src.budget_min,
          budget_max: src.budget_max,
          kind: src.kind,
          visit_duration: src.visit_duration,
          opening_hours: src.opening_hours,
          description: src.description,
          shared_notes: src.shared_notes,
          status: src.status,
        })
        .select("id")
        .single();

      if (iErr || !inserted) {
        if (coverPath) await supabase.storage.from(STORAGE_BUCKETS.media).remove([coverPath]);
        items.push({
          ...base,
          restaurantId: null,
          status: isDuplicateSourceError(iErr) ? "skipped" : "failed",
          reason: isDuplicateSourceError(iErr) ? "已收藏同一支影片／貼文" : getDbErrorMessage(iErr),
        });
        continue;
      }

      if (decision.tagIds.length) {
        await supabase
          .from("restaurant_tags")
          .insert(decision.tagIds.map((tag_id) => ({ restaurant_id: inserted.id, tag_id, workspace_id: target.id })));
      }

      items.push({
        ...base,
        restaurantId: inserted.id,
        status: "copied",
        photoCopied: src.cover_image_path ? coverPath !== null : undefined,
      });
    }
    revalidatePath(routes.workspace(target.id), "layout");
  }
  revalidatePath(routes.workspaces);

  return { ok: true, items };
}
