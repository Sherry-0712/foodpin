/** 記住最後瀏覽的空間，登入後直接回到那裡 */
export const LAST_WORKSPACE_COOKIE = "fp_last_ws";

const WORKSPACE_PATH_RE =
  /^\/w\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/|$)/i;

export function workspaceIdFromPath(pathname: string): string | null {
  return pathname.match(WORKSPACE_PATH_RE)?.[1]?.toLowerCase() ?? null;
}
