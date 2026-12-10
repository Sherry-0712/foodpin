import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";

import { safeRedirectPath } from "@/lib/routes";
import { createClient } from "@/lib/supabase/server";

/**
 * Supabase Email 驗證／密碼重設信件的回呼。
 * 支援兩種格式：
 *   ?code=...                     PKCE（@supabase/ssr 預設）
 *   ?token_hash=...&type=...      自訂 Email 範本
 * 成功後導回站內頁面（只允許相對路徑，防止 open redirect）。
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const next = safeRedirectPath(searchParams.get("next"), "/");

  const supabase = await createClient();
  let ok = false;

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    ok = !error;
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    ok = !error;
  }

  if (ok) {
    const target = type === "recovery" ? "/reset-password" : next;
    return NextResponse.redirect(new URL(target, origin));
  }

  const loginUrl = new URL("/login", origin);
  loginUrl.searchParams.set("error", "auth_callback_failed");
  return NextResponse.redirect(loginUrl);
}
