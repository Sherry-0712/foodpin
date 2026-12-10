"use client";

import Link from "next/link";
import { Check, ChevronsUpDown, LayoutGrid, Plus } from "lucide-react";

import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

import type { ShellWorkspace } from "./types";

export function WorkspaceSwitcher({
  current,
  workspaces,
  className,
}: {
  current: ShellWorkspace;
  workspaces: ShellWorkspace[];
  className?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={cn(
          "flex w-full min-w-0 items-center gap-2.5 rounded-lg px-2 py-2 text-left outline-none transition-colors hover:bg-black/[0.04] focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
      >
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent text-sm font-semibold text-accent-foreground">
          {current.name.charAt(0)}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] text-muted-foreground">目前空間</span>
          <span className="block truncate text-sm font-medium">{current.name}</span>
        </span>
        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-64">
        <DropdownMenuLabel>切換收藏空間</DropdownMenuLabel>
        {workspaces.map((ws) => (
          <DropdownMenuItem key={ws.id} asChild>
            <Link href={routes.workspace(ws.id)}>
              <span className="flex size-6 items-center justify-center rounded bg-accent text-xs font-semibold text-accent-foreground">
                {ws.name.charAt(0)}
              </span>
              <span className="flex-1 truncate">{ws.name}</span>
              {ws.id === current.id ? <Check className="size-4 text-primary" /> : null}
            </Link>
          </DropdownMenuItem>
        ))}
        <DropdownMenuSeparator />
        <DropdownMenuItem asChild>
          <Link href={routes.workspaces}>
            <LayoutGrid />
            所有收藏空間
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href={`${routes.workspaces}?create=1`}>
            <Plus />
            建立新空間
          </Link>
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
