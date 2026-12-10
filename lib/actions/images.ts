"use server";

import { revalidatePath } from "next/cache";

import { getDbErrorMessage } from "@/lib/database/errors";
import { isPathUnder, STORAGE_BUCKETS, storagePaths } from "@/lib/images/constants";
import { routes } from "@/lib/routes";
import { removePaths } from "@/lib/storage/server";
import { createClient } from "@/lib/supabase/server";
import { uuidSchema } from "@/lib/validation/common";

type Result = { ok: true } | { ok: false; message: string };

/** 更換或移除空間封面（只有擁有者，由 RLS 判斷） */
export async function setWorkspaceCover(workspaceIdInput: string, path: string | null): Promise<Result> {
  const workspaceId = uuidSchema.safeParse(workspaceIdInput);
  if (!workspaceId.success) return { ok: false, message: "空間不存在" };
  if (path && !isPathUnder(path, storagePaths.workspaceCover(workspaceId.data))) {
    return { ok: false, message: "圖片路徑不正確，請重新上傳" };
  }

  const supabase = await createClient();
  const { data: before } = await supabase
    .from("workspaces")
    .select("cover_image_path")
    .eq("id", workspaceId.data)
    .maybeSingle();

  const { data, error } = await supabase
    .from("workspaces")
    .update({ cover_image_path: path })
    .eq("id", workspaceId.data)
    .select("id");
  if (error) return { ok: false, message: getDbErrorMessage(error) };
  if (!data?.length) return { ok: false, message: "只有擁有者可以更換空間封面" };

  if (before?.cover_image_path && before.cover_image_path !== path) {
    await removePaths(STORAGE_BUCKETS.media, [before.cover_image_path]);
  }
  revalidatePath(routes.workspace(workspaceId.data), "layout");
  revalidatePath(routes.workspaces);
  return { ok: true };
}

/** 更換或移除自己的頭像 */
export async function setAvatar(path: string | null): Promise<Result> {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const userId = claims?.claims?.sub;
  if (!userId) return { ok: false, message: "請先登入" };
  if (path && !isPathUnder(path, storagePaths.avatar(userId))) {
    return { ok: false, message: "圖片路徑不正確，請重新上傳" };
  }

  const { data: before } = await supabase.from("profiles").select("avatar_path").eq("id", userId).maybeSingle();
  const { error } = await supabase.from("profiles").update({ avatar_path: path }).eq("id", userId);
  if (error) return { ok: false, message: getDbErrorMessage(error) };

  if (before?.avatar_path && before.avatar_path !== path) {
    await removePaths(STORAGE_BUCKETS.avatars, [before.avatar_path]);
  }
  revalidatePath("/", "layout");
  return { ok: true };
}
