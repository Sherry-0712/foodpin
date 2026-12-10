"use client";

import Link from "next/link";
import { LayoutGrid, LogOut, UserRound } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { signOut } from "@/lib/actions/auth";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

import type { ShellUser } from "./types";
import { UserAvatar } from "./user-avatar";

export function UserMenu({
  user,
  showName = false,
  canSignOut = true,
  className,
}: {
  user: ShellUser;
  showName?: boolean;
  /** 預覽模式沒有登入狀態，停用登出 */
  canSignOut?: boolean;
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex min-w-0 items-center gap-2.5 rounded-lg p-1.5 text-left outline-none transition-colors hover:bg-black/[0.04] focus-visible:ring-2 focus-visible:ring-ring",
          showName && "w-full px-2 py-2",
          className,
        )}
        aria-label="帳號選單"
      >
        <UserAvatar name={user.displayName} src={user.avatarUrl} />
        {showName ? (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-medium">{user.displayName}</span>
            {user.email ? (
              <span className="block truncate text-xs text-muted-foreground">{user.email}</span>
            ) : null}
          </span>
        ) : null}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" side={showName ? "top" : "bottom"} className="w-56">
        <DropdownMenuLabel className="truncate">{user.displayName}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href="/account">
            <UserRound />
            個人資料
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={routes.workspaces}>
            <LayoutGrid />
            我的收藏空間
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        {canSignOut && !user.isPreview ? (
          <form action={signOut}>
            <DropdownMenuItem asChild>
              <button type="submit" className="w-full">
                <LogOut />
                登出
              </button>
            </DropdownMenuItem>
          </form>
        ) : (
          <DropdownMenuItem disabled>
            <LogOut />
            登出
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
