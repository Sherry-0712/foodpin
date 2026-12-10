"use client";

import { createBrowserClient } from "@supabase/ssr";

import { getSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * 瀏覽器端 Supabase client。
 * 僅用於需要在瀏覽器直接操作的情境（Storage 上傳、Realtime）。
 * 一般資料讀寫請走 Server Component / Server Action。
 */
export function createClient() {
  const { url, key } = getSupabaseEnv();
  return createBrowserClient<Database>(url, key);
}
