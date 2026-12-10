import "server-only";

import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";

import { getSupabaseEnv } from "@/lib/env";
import type { Database } from "@/types/database";

/**
 * Server Component / Server Action / Route Handler 用的 Supabase client。
 * 使用者的 Session 存在 Cookie，所有查詢都以「該使用者」身份執行並受 RLS 限制。
 */
export async function createClient() {
  const { url, key } = getSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // 在 Server Component 內無法寫 Cookie；Session 更新由 proxy.ts 負責。
        }
      },
    },
  });
}

/**
 * 取得目前登入的使用者 ID；未登入回傳 null。
 * getClaims() 會在本地驗證 JWT 簽章，比 getSession() 安全，比 getUser() 快。
 */
export async function getCurrentUserId(): Promise<string | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) return null;
  return data.claims.sub;
}
