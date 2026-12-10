"use server";

import { revalidatePath } from "next/cache";

import { getDbErrorMessage } from "@/lib/database/errors";
import { STORAGE_BUCKETS, storagePaths } from "@/lib/images/constants";
import { routes } from "@/lib/routes";
import { removePaths } from "@/lib/storage/server";
import { createClient } from "@/lib/supabase/server";
import { fieldErrorsOf, formText, uuidSchema } from "@/lib/validation/common";
import { photoPathsOf, photosBelongTo, readVisitForm } from "@/lib/validation/visit";

import { actionError, actionOk, type ActionState } from "./types";

async function currentUserId(supabase: Awaited<ReturnType<typeof createClient>>) {
  const { data } = await supabase.auth.getClaims();
  return data?.claims?.sub ?? null;
}

function revalidate(workspaceId: string, restaurantId: string) {
  revalidatePath(`${routes.restaurants(workspaceId)}/${restaurantId}`);
  revalidatePath(routes.visits(workspaceId));
  revalidatePath(routes.workspace(workspaceId), "layout");
}

/**
 * 新增自己的用餐紀錄。
 * 餐廳原本是「想吃」時，會自動改成「吃過」（其他狀態不動）。
 */
export async function createVisit(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const restaurantId = uuidSchema.safeParse(formText(formData, "restaurantId"));
  if (!workspaceId.success || !restaurantId.success) return actionError("餐廳不存在");
  const parsed = readVisitForm(formData);
  if (!parsed.success) return actionError("請確認輸入內容", fieldErrorsOf(parsed.error));

  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return actionError("請先登入");
  if (!photosBelongTo(parsed.data.photos, storagePaths.visitPhoto(workspaceId.data, userId))) {
    return actionError("照片路徑不正確，請重新上傳");
  }

  const { error } = await supabase.from("restaurant_visits").insert({
    restaurant_id: restaurantId.data,
    workspace_id: workspaceId.data,
    visit_date: parsed.data.visitDate,
    rating: parsed.data.rating,
    review: parsed.data.review,
    photos: parsed.data.photos,
  });
  if (error) {
    return actionError(error.code === "42501" ? "你沒有權限在這個空間新增紀錄" : getDbErrorMessage(error));
  }

  await supabase
    .from("restaurants")
    .update({ status: "visited" })
    .eq("id", restaurantId.data)
    .eq("workspace_id", workspaceId.data)
    .eq("status", "want_to_visit");

  revalidate(workspaceId.data, restaurantId.data);
  return actionOk("已新增用餐紀錄");
}

/** 修改自己的紀錄（RLS 只允許建立者修改）；被移除的照片會從 Storage 刪除 */
export async function updateVisit(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const restaurantId = uuidSchema.safeParse(formText(formData, "restaurantId"));
  const visitId = uuidSchema.safeParse(formText(formData, "visitId"));
  if (!workspaceId.success || !restaurantId.success || !visitId.success) return actionError("紀錄不存在");
  const parsed = readVisitForm(formData);
  if (!parsed.success) return actionError("請確認輸入內容", fieldErrorsOf(parsed.error));

  const supabase = await createClient();
  const userId = await currentUserId(supabase);
  if (!userId) return actionError("請先登入");
  if (!photosBelongTo(parsed.data.photos, storagePaths.visitPhoto(workspaceId.data, userId))) {
    return actionError("照片路徑不正確，請重新上傳");
  }

  const { data: before } = await supabase
    .from("restaurant_visits")
    .select("photos")
    .eq("id", visitId.data)
    .eq("user_id", userId)
    .maybeSingle();
  if (!before) return actionError("只能修改自己的紀錄");

  const { data, error } = await supabase
    .from("restaurant_visits")
    .update({
      visit_date: parsed.data.visitDate,
      rating: parsed.data.rating,
      review: parsed.data.review,
      photos: parsed.data.photos,
    })
    .eq("id", visitId.data)
    .eq("workspace_id", workspaceId.data)
    .select("id");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("只能修改自己的紀錄");

  const removed = photoPathsOf(before.photos).filter((p) => !parsed.data.photos.includes(p));
  await removePaths(STORAGE_BUCKETS.media, removed);

  revalidate(workspaceId.data, restaurantId.data);
  return actionOk("已更新用餐紀錄");
}

/** 刪除自己的紀錄與照片 */
export async function deleteVisit(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const workspaceId = uuidSchema.safeParse(formText(formData, "workspaceId"));
  const restaurantId = uuidSchema.safeParse(formText(formData, "restaurantId"));
  const visitId = uuidSchema.safeParse(formText(formData, "visitId"));
  if (!workspaceId.success || !restaurantId.success || !visitId.success) return actionError("紀錄不存在");

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("restaurant_visits")
    .delete()
    .eq("id", visitId.data)
    .eq("workspace_id", workspaceId.data)
    .select("photos");
  if (error) return actionError(getDbErrorMessage(error));
  if (!data?.length) return actionError("只能刪除自己的紀錄");

  await removePaths(STORAGE_BUCKETS.media, photoPathsOf(data[0].photos));
  revalidate(workspaceId.data, restaurantId.data);
  return actionOk("已刪除用餐紀錄");
}
