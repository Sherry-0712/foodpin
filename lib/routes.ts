/** 路由工具：集中管理路徑，避免各處手寫字串。 */

export const routes = {
  home: "/",
  login: "/login",
  signup: "/signup",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  workspaces: "/workspaces",
  welcome: "/welcome",
  invite: (code: string) => `/invite/${encodeURIComponent(code)}`,
  workspace: (id: string) => `/w/${id}`,
  restaurants: (id: string) => `/w/${id}/restaurants`,
  newRestaurant: (id: string) => `/w/${id}/restaurants/new`,
  regions: (id: string) => `/w/${id}/regions`,
  map: (id: string) => `/w/${id}/map`,
  visits: (id: string) => `/w/${id}/visits`,
  members: (id: string) => `/w/${id}/members`,
  settings: (id: string) => `/w/${id}/settings`,
} as const;

const PROTECTED_PREFIXES = ["/w/", "/workspaces", "/account", "/welcome"];

export function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some(
    (p) => pathname === p.replace(/\/$/, "") || pathname.startsWith(p),
  );
}

/**
 * 只接受站內相對路徑，防止 open redirect（例如 ?next=https://evil.com 或 //evil.com）。
 */
export function safeRedirectPath(
  next: string | null | undefined,
  fallback = "/workspaces",
): string {
  if (!next) return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return fallback;
  }
  try {
    const url = new URL(next, "http://localhost");
    if (url.host !== "localhost") return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
