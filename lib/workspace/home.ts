import "server-only";

import { cookies } from "next/headers";

import { getMyWorkspaces } from "@/lib/data/workspaces";
import { routes } from "@/lib/routes";

import { LAST_WORKSPACE_COOKIE } from "./last-workspace";

/** 登入後的首頁：最後瀏覽的空間 → 第一個空間 → 我的收藏空間（建立第一個） */
export async function getHomePath(): Promise<string> {
  const workspaces = await getMyWorkspaces();
  if (workspaces.length === 0) return routes.workspaces;

  const last = (await cookies()).get(LAST_WORKSPACE_COOKIE)?.value;
  const target = workspaces.find((w) => w.id === last) ?? workspaces[0];
  return routes.workspace(target.id);
}
