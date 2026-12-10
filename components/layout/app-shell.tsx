import { SetupNotice } from "@/components/common/setup-notice";

import { AppSidebar } from "./app-sidebar";
import { BottomNav } from "./bottom-nav";
import { MobileHeader } from "./mobile-header";
import type { ShellUser, ShellWorkspace } from "./types";

/**
 * Workspace 內所有頁面的外框。
 * 桌面：左側 Sidebar + 主內容
 * 手機：頂部列 + 主內容 + 底部導覽列
 */
export function AppShell({
  workspace,
  workspaces,
  user,
  showSetupNotice,
  children,
}: {
  workspace: ShellWorkspace;
  workspaces: ShellWorkspace[];
  user: ShellUser;
  showSetupNotice?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh">
      <AppSidebar workspace={workspace} workspaces={workspaces} user={user} />
      <div className="flex min-w-0 flex-1 flex-col">
        {showSetupNotice ? <SetupNotice /> : null}
        <MobileHeader workspace={workspace} workspaces={workspaces} user={user} />
        {/* 底部預留導覽列高度（手機） */}
        <main className="flex-1 pb-24 md:pb-10">
          <div className="mx-auto w-full max-w-6xl px-4 py-5 sm:px-6 md:px-8 md:py-8">
            {children}
          </div>
        </main>
      </div>
      <BottomNav workspaceId={workspace.id} canSignOut={!user.isPreview} />
    </div>
  );
}
