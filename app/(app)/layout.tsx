import { redirect } from "next/navigation";

import { isSupabaseConfigured } from "@/lib/env";
import { routes } from "@/lib/routes";
import { getCurrentUserId } from "@/lib/supabase/server";

/**
 * 需要登入的區域。
 * proxy.ts 已先做樂觀導向；這裡在伺服器端再確認一次，
 * 避免 proxy 被略過時仍能讀到頁面。
 */
export default async function ProtectedLayout({ children }: { children: React.ReactNode }) {
  // 尚未設定 Supabase：進入預覽模式（只有版面，不讀寫任何資料），頁面會顯示設定提示。
  if (!isSupabaseConfigured) return children;

  const userId = await getCurrentUserId();
  if (!userId) redirect(routes.login);

  return children;
}
