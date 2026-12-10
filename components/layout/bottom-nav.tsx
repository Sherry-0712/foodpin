"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Menu, Plus } from "lucide-react";
import { useState } from "react";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import {
  MOBILE_PRIMARY_NAV_KEYS,
  WORKSPACE_NAV,
  isNavActive,
  type NavItem,
} from "@/lib/constants/nav";
import { signOut } from "@/lib/actions/auth";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const primaryItems = MOBILE_PRIMARY_NAV_KEYS.map(
  (key) => WORKSPACE_NAV.find((i) => i.key === key)!,
);
const moreItems = WORKSPACE_NAV.filter(
  (i) => !(MOBILE_PRIMARY_NAV_KEYS as readonly string[]).includes(i.key),
);

function TabLink({
  item,
  workspaceId,
  active,
}: {
  item: NavItem;
  workspaceId: string;
  active: boolean;
}) {
  const Icon = item.icon;
  return (
    <Link
      href={item.href(workspaceId)}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] transition-colors",
        active ? "font-medium text-primary" : "text-muted-foreground",
      )}
    >
      <Icon className="size-[22px]" strokeWidth={active ? 2.25 : 1.75} />
      {item.label === "Dashboard" ? "首頁" : item.label}
    </Link>
  );
}

/**
 * 手機版底部導覽列（md 以下顯示）
 * [首頁] [我的收藏] [＋新增] [美食地圖] [更多]
 */
export function BottomNav({ workspaceId, canSignOut = true }: { workspaceId: string; canSignOut?: boolean }) {
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const moreActive = moreItems.some((i) => isNavActive(i, workspaceId, pathname));

  const [home, saved, map] = primaryItems;

  return (
    <nav
      aria-label="主要導覽"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-card/95 pb-safe backdrop-blur supports-[backdrop-filter]:bg-card/85 md:hidden"
    >
      <div className="mx-auto flex h-16 max-w-lg items-stretch px-2">
        <TabLink item={home} workspaceId={workspaceId} active={isNavActive(home, workspaceId, pathname)} />
        <TabLink item={saved} workspaceId={workspaceId} active={isNavActive(saved, workspaceId, pathname)} />

        <div className="flex flex-1 items-center justify-center">
          <Link
            href={routes.newRestaurant(workspaceId)}
            aria-label="新增餐廳"
            className="-mt-6 flex size-14 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg shadow-primary/30 ring-4 ring-background transition-transform active:scale-95"
          >
            <Plus className="size-7" strokeWidth={2.25} />
          </Link>
        </div>

        <TabLink item={map} workspaceId={workspaceId} active={isNavActive(map, workspaceId, pathname)} />

        <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
          <SheetTrigger
            className={cn(
              "flex flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] outline-none",
              moreActive ? "font-medium text-primary" : "text-muted-foreground",
            )}
          >
            <Menu className="size-[22px]" strokeWidth={moreActive ? 2.25 : 1.75} />
            更多
          </SheetTrigger>
          <SheetContent side="bottom">
            <SheetHeader className="pb-0">
              <SheetTitle>更多功能</SheetTitle>
              <SheetDescription className="sr-only">其他頁面導覽</SheetDescription>
            </SheetHeader>
            <ul className="grid grid-cols-2 gap-2 px-4 pb-3">
              {moreItems.map((item) => {
                const Icon = item.icon;
                const active = isNavActive(item, workspaceId, pathname);
                return (
                  <li key={item.key}>
                    <Link
                      href={item.href(workspaceId)}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        "flex items-center gap-3 rounded-xl border bg-card px-4 py-4 text-sm",
                        active && "border-primary/40 bg-sidebar-active text-primary",
                      )}
                    >
                      <Icon className="size-5" />
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
            {canSignOut ? (
              <form action={signOut} className="border-t px-4 pb-6 pt-3">
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <LogOut className="size-4" />
                  登出
                </button>
              </form>
            ) : null}
          </SheetContent>
        </Sheet>
      </div>
    </nav>
  );
}
