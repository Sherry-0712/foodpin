import "server-only";

import { redirect } from "next/navigation";

import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentUserId } from "@/lib/supabase/server";
import { safeRedirectPath } from "@/lib/routes";

/** 已登入的人進到登入／註冊頁時，直接導回去 */
export async function redirectIfSignedIn(next?: string | string[]) {
  if (!isSupabaseConfigured) return;
  if (await getCurrentUserId()) {
    redirect(safeRedirectPath(typeof next === "string" ? next : null, "/"));
  }
}

export function firstParam(value: string | string[] | undefined): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}
