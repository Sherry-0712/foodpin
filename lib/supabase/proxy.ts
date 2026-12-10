import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";

import { getSupabaseEnv } from "@/lib/env";
import { isProtectedPath } from "@/lib/routes";
import { LAST_WORKSPACE_COOKIE, workspaceIdFromPath } from "@/lib/workspace/last-workspace";

/**
 * 在每個請求前刷新 Supabase Session，並把更新後的 Cookie 寫回回應。
 * 這裡只做「是否登入」的樂觀檢查；真正的權限判斷由資料庫 RLS 負責。
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = getSupabaseEnv();

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [k, v] of Object.entries(headers ?? {})) {
          response.headers.set(k, v);
        }
      },
    },
  });

  // 不要在 createServerClient 與 getClaims 之間放其他邏輯。
  const { data } = await supabase.auth.getClaims();
  const isLoggedIn = Boolean(data?.claims?.sub);

  const { pathname, search } = request.nextUrl;
  if (!isLoggedIn && isProtectedPath(pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("next", pathname + search);
    const redirect = NextResponse.redirect(loginUrl);
    // 保留刷新過程中可能寫入的 Cookie
    for (const c of response.cookies.getAll()) redirect.cookies.set(c);
    return redirect;
  }

  // 記住最後瀏覽的空間（只存 ID；是否為成員仍由頁面與 RLS 判斷）
  const workspaceId = isLoggedIn ? workspaceIdFromPath(pathname) : null;
  if (workspaceId && request.cookies.get(LAST_WORKSPACE_COOKIE)?.value !== workspaceId) {
    response.cookies.set(LAST_WORKSPACE_COOKIE, workspaceId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 365,
    });
  }

  return response;
}
