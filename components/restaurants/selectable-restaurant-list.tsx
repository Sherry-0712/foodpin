"use client";

import { Check, CheckSquare, Copy, X } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import type { RestaurantListItem } from "@/lib/data/restaurants";
import type { ViewMode } from "@/lib/restaurants/filters";
import { cn } from "@/lib/utils";

import { CopyDialog, type CopyTarget } from "./copy-dialog";
import { RestaurantCard } from "./restaurant-card";
import { RestaurantRow } from "./restaurant-row";

/** 收藏列表：一般瀏覽，或進入「選取」模式一次複製多間到其他空間 */
export function SelectableRestaurantList({
  items,
  coverUrls,
  view,
  workspaceId,
  detailBase,
  targets,
}: {
  items: RestaurantListItem[];
  coverUrls: Record<string, string | null>;
  view: ViewMode;
  workspaceId: string;
  detailBase: string;
  targets: CopyTarget[];
}) {
  const [selecting, setSelecting] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [dialogOpen, setDialogOpen] = useState(false);

  const toggle = (id: string) =>
    setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));
  const exit = () => {
    setSelecting(false);
    setSelected([]);
  };
  const allSelected = items.length > 0 && selected.length === items.length;

  /** 選取模式時，蓋在卡片上的透明按鈕（點整張卡片就能勾選） */
  const overlay = (r: RestaurantListItem) =>
    selecting ? (
      <button
        type="button"
        onClick={() => toggle(r.id)}
        aria-pressed={selected.includes(r.id)}
        aria-label={`選取 ${r.name}`}
        className={cn(
          "absolute inset-0 z-20 flex items-start justify-end rounded-[inherit] p-3 transition-colors",
          selected.includes(r.id) ? "bg-primary/10 ring-2 ring-primary ring-inset" : "hover:bg-black/[0.03]",
        )}
      >
        <span
          className={cn(
            "flex size-6 items-center justify-center rounded-full border-2 bg-card shadow-sm",
            selected.includes(r.id) ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40",
          )}
        >
          {selected.includes(r.id) ? <Check className="size-4" strokeWidth={3} /> : null}
        </span>
      </button>
    ) : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-end gap-2">
        {selecting ? (
          <>
            <span className="mr-auto text-sm text-muted-foreground">已選 {selected.length} 間</span>
            <Button variant="ghost" size="sm" onClick={() => setSelected(allSelected ? [] : items.map((r) => r.id))}>
              {allSelected ? "取消全選" : "全選"}
            </Button>
            <Button variant="outline" size="sm" onClick={exit}>
              <X />
              結束選取
            </Button>
          </>
        ) : (
          <Button variant="ghost" size="sm" onClick={() => setSelecting(true)}>
            <CheckSquare />
            選取多間
          </Button>
        )}
      </div>

      {view === "list" ? (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {items.map((r) => (
            <li key={r.id} className="relative">
              <RestaurantRow as="div" restaurant={r} href={`${detailBase}/${r.id}`} coverUrl={coverUrls[r.id]} />
              {overlay(r)}
            </li>
          ))}
        </ul>
      ) : (
        <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
          {items.map((r) => (
            <li key={r.id} className="relative rounded-2xl">
              <RestaurantCard restaurant={r} href={`${detailBase}/${r.id}`} coverUrl={coverUrls[r.id]} />
              {overlay(r)}
            </li>
          ))}
        </ul>
      )}

      {selecting ? (
        <div className="sticky bottom-20 z-30 flex items-center gap-3 rounded-2xl border bg-card/95 p-3 shadow-lg backdrop-blur md:bottom-4">
          <span className="flex-1 text-sm">
            {selected.length ? `已選 ${selected.length} 間餐廳` : "點選餐廳卡片來選取"}
          </span>
          <Button disabled={!selected.length} onClick={() => setDialogOpen(true)}>
            <Copy />
            複製到其他空間
          </Button>
        </div>
      ) : null}

      <CopyDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        sourceWorkspaceId={workspaceId}
        restaurantIds={selected}
        title={selected.length === 1 ? items.find((r) => r.id === selected[0])?.name ?? "1 間餐廳" : `${selected.length} 間餐廳`}
        targets={targets}
        onDone={exit}
      />
    </div>
  );
}
