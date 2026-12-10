import type { ShellUser, ShellWorkspace } from "./types";
import { UserMenu } from "./user-menu";
import { WorkspaceSwitcher } from "./workspace-switcher";

/** 手機版頂部列：Workspace 切換 + 帳號 */
export function MobileHeader({
  workspace,
  workspaces,
  user,
}: {
  workspace: ShellWorkspace;
  workspaces: ShellWorkspace[];
  user: ShellUser;
}) {
  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 border-b bg-background/90 px-3 py-1.5 backdrop-blur md:hidden">
      <WorkspaceSwitcher current={workspace} workspaces={workspaces} className="flex-1" />
      <UserMenu user={user} />
    </header>
  );
}
