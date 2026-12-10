import "server-only";

import { cache } from "react";

import { STORAGE_BUCKETS } from "@/lib/images/constants";
import { signPath } from "@/lib/storage/server";
import { createClient } from "@/lib/supabase/server";

export type CurrentUser = {
  id: string;
  email: string | null;
  displayName: string;
  avatarPath: string | null;
  avatarUrl: string | null;
};

/** 目前登入者與其 profile；同一次請求內只查詢一次 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) return null;

  const { data: profile } = await supabase
    .from("profiles")
    .select("display_name, avatar_path")
    .eq("id", claims.sub)
    .maybeSingle();

  const email = typeof claims.email === "string" ? claims.email : null;
  const avatarPath = profile?.avatar_path ?? null;
  return {
    id: claims.sub,
    email,
    displayName: profile?.display_name ?? email?.split("@")[0] ?? "使用者",
    avatarPath,
    avatarUrl: await signPath(STORAGE_BUCKETS.avatars, avatarPath),
  };
});
