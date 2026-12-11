"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { LayoutGrid } from "lucide-react";

import { PLACE_KIND_META, type PlaceKind } from "@/lib/constants/restaurant";
import { cn } from "@/lib/utils";

import { PlaceKindIcon } from "./place-kind-icon";

/**
 * 「全部／餐廳／景點」分頁。寫在網址參數 kind，列表與地圖共用。
 * 切換時保留其他篩選，但清除「類型」（餐廳類型與景點類型不通用）。
 */
export function KindTabs({ current, counts }: { current?: PlaceKind; counts?: Partial<Record<PlaceKind | "all", number>> }) {
  const pathname = usePathname();
  const params = useSearchParams();

  function href(kind?: PlaceKind) {
    const next = new URLSearchParams(params.toString());
    if (kind) next.set("kind", kind);
    else next.delete("kind");
    next.delete("cuisine");
    next.delete("notice");
    const qs = next.toString();
    return qs ? `${pathname}?${qs}` : pathname;
  }

  const tabs: { key: PlaceKind | undefined; label: string; icon: React.ReactNode }[] = [
    { key: undefined, label: "全部", icon: <LayoutGrid className="size-4" aria-hidden /> },
    ...(Object.keys(PLACE_KIND_META) as PlaceKind[]).map((k) => ({
      key: k,
      label: PLACE_KIND_META[k].label,
      icon: <PlaceKindIcon kind={k} className="size-4" />,
    })),
  ];

  return (
    <nav aria-label="收藏種類" className="flex gap-1 rounded-xl border bg-card p-1">
      {tabs.map((t) => {
        const active = current === t.key;
        const count = counts?.[t.key ?? "all"];
        return (
          <Link
            key={t.label}
            href={href(t.key)}
            replace
            scroll={false}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
              active ? "bg-primary text-primary-foreground shadow-sm" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
            )}
          >
            {t.icon}
            {t.label}
            {count !== undefined ? <span className={cn("text-xs tabular-nums", active ? "opacity-80" : "opacity-70")}>{count}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}
