import { notFound } from "next/navigation";

import { AppShell } from "@/components/layout/app-shell";
import { getCurrentUser } from "@/lib/data/session";
import { getMyWorkspaces, getWorkspaceContext } from "@/lib/data/workspaces";
import { isSupabaseConfigured } from "@/lib/env";
import {
  PREVIEW_WORKSPACE_ID,
  getPreviewShellData,
  isValidWorkspaceId,
} from "@/lib/workspace/shell";

export default async function WorkspaceLayout({
  children,
  params,
}: LayoutProps<"/w/[workspaceId]">) {
  const { workspaceId } = await params;

  if (!isSupabaseConfigured) {
    if (workspaceId !== PREVIEW_WORKSPACE_ID) notFound();
    return (
      <AppShell {...getPreviewShellData()} showSetupNotice>
        {children}
      </AppShell>
    );
  }

  // 格式不正確的 ID 直接 404，不送到資料庫查詢
  if (!isValidWorkspaceId(workspaceId)) notFound();

  // 不是成員（或空間不存在）一律 404，不洩漏空間是否存在
  const [context, workspaces, user] = await Promise.all([
    getWorkspaceContext(workspaceId),
    getMyWorkspaces(),
    getCurrentUser(),
  ]);
  if (!context || !user) notFound();

  return (
    <AppShell
      workspace={{ id: context.workspace.id, name: context.workspace.name }}
      workspaces={workspaces.map((w) => ({ id: w.id, name: w.name }))}
      user={{ displayName: user.displayName, email: user.email, avatarUrl: user.avatarUrl }}
    >
      {children}
    </AppShell>
  );
}
