"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { RESTAURANT_STATUSES, type RestaurantStatus } from "@/lib/constants/restaurant";
import { findDuplicateRestaurants, type DuplicateCandidate } from "@/lib/data/restaurants";
import { getDbErrorMessage, isDuplicateSourceError } from "@/lib/database/errors";
import { isPathUnder, STORAGE_BUCKETS, storagePaths } from "@/lib/images/constants";
import { parseSourceUrl } from "@/lib/source-links";
import { routes } from "@/lib/routes";
import { removePaths } from "@/lib/storage/server";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsOf, formText, uuidSchema } from "@/lib/validation/common";
import { readRestaurantForm, type RestaurantFormValues } from "@/lib/validation/restaurant";

import { actionError, type ActionState } from "./types";

export type RestaurantActionState =
  | (NonNullable<ActionState> & {
      duplicates?: DuplicateCandidate[];
      conflict?: boolean;
    })
  | null;

function toRow(v: RestaurantFormValues) {
  return {
    kind: v.kind,
    name: v.name,
    source_url: v.sourceUrl,
    cover_image_path: v.coverImagePath,
    city: v.city,
    district: v.district,
    address: v.address,
    latitude: v.latitude,
    longitude: v.longitude,
    google_maps_url: v.googleMapsUrl,
    nearest_mrt_station: v.nearestMrtStation,
    mrt_line: v.mrtLine,
    walking_minutes: v.walkingMinutes,
    cuisine_type: v.cuisineType,
    budget_min: v.budgetMin,
    budget_max: v.budgetMax,
    visit_duration: v.visitDuration,
    opening_hours: v.openingHours,
    description: v.description,
    shared_notes: v.sharedNotes,
    status: v.status,
  };
}

function revalidateWorkspace(workspaceId: string) {
  revalidatePath(routes.workspace(workspaceId), "layout");
  revalidatePath(routes.workspaces);
}

/** 讓標籤與表單選擇一致：刪除取消勾選的、新增新勾選的 */
async function syncTags(
  supabase: Awaited<ReturnType<typeof createClient>>,
  workspaceId: string,
  restaurantId: string,
  tagIds: string[],
): Promise<string | null> {
  const { data: current, error } = await supabase
    .from("restaurant_tags")
    .select("tag_id")
    .eq("restaurant_id", restaurantId);
  if (error) return getDbErrorMessage(error);

  const currentIds = new Set((current ?? []).map((r) => r.tag_id));
  const wanted = new Set(tagIds);
  const toRemove = [...currentIds].filter((id) => !wanted.has(id));
  const toAdd = [...wanted].filter((id) => !currentIds.has(id));

  if (toRemove.length) {
    const { error: e } = await supabase
      .from("restaurant_tags")
      .delete()
      .eq("restaurant_id", restaurantId)
      .in("tag_id", toRemove);
    if (e) return getDbErrorMessage(e);
  }
  if (toAdd.length) {
    const { error: e } = await supabase
      .from("restaurant_tags")
      .insert(toAdd.map((tag_id) => ({ restaurant_id: restaurantId, tag_id, workspace_id: workspaceId })));
    if (e) return getDbErrorMessage(e);
  }
  return null;
}

function sourceOf(url: string | null | undefined) {
  const parsed = url ? parseSourceUrl(url) : null;
  return parsed ? { platform: parsed.platform, key: parsed.key } : null;
}

/** 表單輸入時即時檢查是否已收藏過（同一支影片／貼文，或同名同區） */
export async function checkRestaurantDuplicates(input: {
  workspaceId: string;
  sourceUrl?: string;
  name?: string;
  district?: string;
  excludeId?: string;
}): Promise<DuplicateCandidate[]> {
  const ws = uuidSchema.safeParse(input.workspaceId);
  if (!ws.success) return [];
  const source = sourceOf(input.sourceUrl);
  if (!source && !input.name?.trim()) return [];
  return findDuplicateRestaurants(ws.data, {
    source,
    name: input.name?.slice(0, 100),
    district: input.district?.slice(0, 20) || null,
    excludeId: input.excludeId,
  });
}

export async function createRestaurant(
  _prev: RestaurantActionState,
  formData: FormData,
): Promise<RestaurantActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  if (!workspaceId.success) return actionError("空間不存在");
  const parsed = readRestaurantForm(formData);
  if (!parsed.success) return actionError("請確認標示紅字的欄位", fieldErrorsOf(parsed.error));
  const values = parsed.data;

  if (values.coverImagePath && !isPathUnder(values.coverImagePath, storagePaths.restaurantCover(workspaceId.data))) {
    return actionError("圖片路徑不正確，請重新上傳");
  }

  // 重複收藏：同一支影片／貼文一律擋下；同名同區需使用者確認
  const duplicates = await findDuplicateRestaurants(workspaceId.data, {
    source: sourceOf(values.sourceUrl),
    name: values.name,
    district: values.district,
  });
  const sourceDuplicate = duplicates.find((d) => d.reason === "source");
  if (sourceDuplicate) {
    return { ...actionError("這支影片／貼文已經收藏在這個空間了"), duplicates: [sourceDuplicate] };
  }
  if (duplicates.length && formText(formData, "confirmDuplicate") !== "1") {
    return { ...actionError("這個空間可能已經收藏過這間餐廳"), duplicates };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("restaurants")
    .insert({ workspace_id: workspaceId.data, ...toRow(values) })
    .select("id")
    .single();
  if (error || !data) {
    if (isDuplicateSourceError(error)) return actionError("這支影片／貼文已經收藏在這個空間了");
    return actionError(error?.code === "42501" ? "你沒有權限在這個空間新增餐廳" : getDbErrorMessage(error));
  }

  const tagError = await syncTags(supabase, workspaceId.data, data.id, values.tagIds);
  revalidateWorkspace(workspaceId.data);
  const detail = `${routes.restaurants(workspaceId.data)}/${data.id}`;
  redirect(tagError ? `${detail}?notice=tags_failed` : `${detail}?notice=created`);
}

export async function updateRestaurant(
  _prev: RestaurantActionState,
  formData: FormData,
): Promise<RestaurantActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const restaurantId = uuidSchema.safeParse(formText(formData, "restaurantId"));
  const expectedUpdatedAt = formText(formData, "updatedAt");
  if (!workspaceId.success || !restaurantId.success || !expectedUpdatedAt) return actionError("餐廳不存在");

  const parsed = readRestaurantForm(formData);
  if (!parsed.success) return actionError("請確認標示紅字的欄位", fieldErrorsOf(parsed.error));
  const values = parsed.data;

  if (values.coverImagePath && !isPathUnder(values.coverImagePath, storagePaths.restaurantCover(workspaceId.data))) {
    return actionError("圖片路徑不正確，請重新上傳");
  }

  const supabase = await createClient();
  const { data: before } = await supabase
    .from("restaurants")
    .select("cover_image_path")
    .eq("id", restaurantId.data)
    .eq("workspace_id", workspaceId.data)
    .maybeSingle();
  if (!before) return actionError("餐廳不存在，或你沒有權限編輯");

  // 樂觀鎖：只有在資料沒被其他人改過時才更新，避免覆蓋別人剛存的內容
  const { data, error } = await supabase
    .from("restaurants")
    .update(toRow(values))
    .eq("id", restaurantId.data)
    .eq("workspace_id", workspaceId.data)
    .eq("updated_at", expectedUpdatedAt)
    .select("id");
  if (error) {
    if (isDuplicateSourceError(error)) return actionError("這支影片／貼文已經收藏在這個空間的另一間餐廳");
    return actionError(getDbErrorMessage(error));
  }
  if (!data?.length) {
    return {
      ...actionError("其他成員剛剛修改了這間餐廳。為了避免覆蓋對方的內容，請重新載入後再編輯。"),
      conflict: true,
    };
  }

  const tagError = await syncTags(supabase, workspaceId.data, restaurantId.data, values.tagIds);

  if (before.cover_image_path && before.cover_image_path !== values.coverImagePath) {
    await removePaths(STORAGE_BUCKETS.media, [before.cover_image_path]);
  }

  revalidateWorkspace(workspaceId.data);
  const detail = `${routes.restaurants(workspaceId.data)}/${restaurantId.data}`;
  redirect(tagError ? `${detail}?notice=tags_failed` : `${detail}?notice=updated`);
}

/** 詳細頁快速切換收藏狀態（不需要樂觀鎖：只改單一欄位，最後一次為準） */
export async function setRestaurantStatus(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const restaurantId = uuidSchema.safeParse(formText(formData, "restaurantId"));
  const status = formText(formData, "status") as RestaurantStatus;
  if (!workspaceId.success || !restaurantId.success) return actionError("餐廳不存在");
  if (!RESTAURANT_STATUSES.includes(status)) return actionError("收藏狀態不正確");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("restaurants")
    .update({ status })
    .eq("id", restaurantId.data)
    .eq("workspace_id", workspaceId.data)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("餐廳不存在，或你沒有權限編輯");

  revalidateWorkspace(workspaceId.data);
  return { ok: true, message: "已更新收藏狀態", at: Date.now() };
}

export async function deleteRestaurant(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const restaurantId = uuidSchema.safeParse(formText(formData, "restaurantId"));
  if (!workspaceId.success || !restaurantId.success) return actionError("餐廳不存在");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("restaurants")
    .delete()
    .eq("id", restaurantId.data)
    .eq("workspace_id", workspaceId.data)
    .select("cover_image_path");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("只有擁有者與管理員可以刪除餐廳");

  await removePaths(STORAGE_BUCKETS.media, [data[0].cover_image_path]);
  revalidateWorkspace(workspaceId.data);
  redirect(`${routes.restaurants(workspaceId.data)}?notice=deleted`);
}
