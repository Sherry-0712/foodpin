/**
 * 公開環境變數（會被打包進瀏覽器）。
 *
 * 注意：這裡只能放「可公開」的值。Supabase Service Role Key 絕對不可以
 * 加上 NEXT_PUBLIC_ 前綴，也不可以在 app/ 或 components/ 內被引用。
 *
 * Next.js 只會在建置時替換「字面上」的 process.env.NEXT_PUBLIC_XXX，
 * 所以這裡必須逐一寫出，不能用動態 key 讀取。
 */
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseKey =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ??
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseKey);

export function getSupabaseEnv(): { url: string; key: string } {
  if (!supabaseUrl || !supabaseKey) {
    throw new Error(
      "缺少 Supabase 環境變數。請複製 .env.example 為 .env.local，並填入 " +
        "NEXT_PUBLIC_SUPABASE_URL 與 NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY（或 NEXT_PUBLIC_SUPABASE_ANON_KEY）。",
    );
  }
  return { url: supabaseUrl, key: supabaseKey };
}

export const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "") ?? "http://localhost:3000";
