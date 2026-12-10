"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Plus } from "lucide-react";

import { Logo } from "@/components/common/logo";
import { Button } from "@/components/ui/button";
import { WORKSPACE_NAV, isNavActive } from "@/lib/constants/nav";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

import type { ShellUser, ShellWorkspace } from "./types";
import { UserMenu } from "./user-menu";
import { WorkspaceSwitcher } from "./workspace-switcher";

/** 桌面版左側 Sidebar（md 以上顯示） */
export function AppSidebar({
  workspace,
  workspaces,
  user,
}: {
  workspace: ShellWorkspace;
  workspaces: ShellWorkspace[];
  user: ShellUser;
}) {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar md:flex">
      <div className="px-5 pb-3 pt-5">
        <Logo href={routes.workspace(workspace.id)} />
      </div>

      <div className="px-3">
        <WorkspaceSwitcher current={workspace} workspaces={workspaces} />
      </div>

      <div className="px-4 py-3">
        <Button asChild className="w-full">
          <Link href={routes.newRestaurant(workspace.id)}>
            <Plus />
            新增餐廳
          </Link>
        </Button>
      </div>

      <nav aria-label="主要導覽" className="flex-1 overflow-y-auto px-3 py-1">
        <ul className="space-y-0.5">
          {WORKSPACE_NAV.map((item) => {
            const active = isNavActive(item, workspace.id, pathname);
            const Icon = item.icon;
            return (
              <li key={item.key}>
                <Link
                  href={item.href(workspace.id)}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                    active
                      ? "bg-sidebar-active font-medium text-primary"
                      : "text-sidebar-foreground/80 hover:bg-black/[0.04] hover:text-sidebar-foreground",
                  )}
                >
                  <Icon className="size-[18px]" strokeWidth={active ? 2.25 : 1.75} />
                  {item.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <UserMenu user={user} showName />
      </div>
    </aside>
  );
}
