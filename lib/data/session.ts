import "server-only";

import { cache } from "react";

import { resolveAvatarSrc } from "@/lib/constants/presets";
import { STORAGE_BUCKETS } from "@/lib/images/constants";
import { signPath } from "@/lib/storage/server";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string | null;
  displayName: string;
  avatarPath: string | null;
  /** 選的預設頭像 id（cat、shiba…） */
  avatarPreset: string | null;
  /** 上傳的頭像（signed URL）；沒有上傳時為 null */
  uploadedAvatarUrl: string | null;
  /** 顯示用頭像：上傳照片 → 預設頭像 → 自動分配，一定有值 */
  avatarUrl: string;
  /** 新註冊、還沒選頭像也沒上傳：要先到歡迎頁選頭像 */
  needsOnboarding: boolean;
};

/** 目前登入者與其 profile；同一次請求內只查詢一次 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_path, avatar_preset")
    .eq("id", claims.sub)
    .maybeSingle();

  const email = typeof claims.email === "string" ? claims.email : null;
  const avatarPath = profile?.avatar_path ?? null;
  const avatarPreset = profile?.avatar_preset ?? null;
  const uploadedAvatarUrl = await signPath(STORAGE_BUCKETS.avatars, avatarPath);
  return {
    id: claims.sub,
    email,
    displayName: profile?.display_name ?? email?.split("@")[0] ?? "使用者",
    avatarPath,
    avatarPreset,
    uploadedAvatarUrl,
    avatarUrl: resolveAvatarSrc(uploadedAvatarUrl, avatarPreset, claims.sub),
    // profile 尚未建立（極少見）時不要卡住使用者
    needsOnboarding: Boolean(profile) && !avatarPath && !avatarPreset,
  };
});
