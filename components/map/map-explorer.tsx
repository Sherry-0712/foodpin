"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { ChevronRight, Clapperboard, List, Map as MapIcon, MapPinOff, Navigation, Sparkles, X } from "lucide-react";

import { CoverImage } from "@/components/common/cover-image";
import { PlaceKindIcon } from "@/components/restaurants/place-kind-icon";
import { StatusBadge } from "@/components/restaurants/status-badge";
import { Button } from "@/components/ui/button";
import {
  PLACE_KIND_META,
  RESTAURANT_STATUSES,
  STATUS_MARKER_COLOR,
  statusLabel,
  type PlaceKind,
  type RestaurantStatus,
} from "@/lib/constants/restaurant";
import type { MapMarkerData } from "@/lib/maps/types";
import { cn } from "@/lib/utils";

import { RestaurantMap } from "./restaurant-map";

/** 地圖頁使用的餐廳資料（由伺服器整理好，傳給瀏覽器） */
export type MapRestaurant = {
  id: string;
  kind: PlaceKind;
  name: string;
  lat: number | null;
  lng: number | null;
  status: RestaurantStatus;
  subtitle: string;
  budget: string | null;
  coverUrl: string | null;
  sourceUrl: string | null;
  sourceLabel: string | null;
  directionsUrl: string | null;
  href: string;
  editHref: string;
};

function PopupCard({ r, onClose }: { r: MapRestaurant; onClose?: () => void }) {
  return (
    <div className="relative">
      {onClose ? (
        <button
          type="button"
          onClick={onClose}
          aria-label="關閉"
          className="absolute right-2 top-2 z-10 flex size-7 items-center justify-center rounded-full bg-card/90 shadow"
        >
          <X className="size-4" />
        </button>
      ) : null}
      <CoverImage src={r.coverUrl} alt={r.name} kind={r.kind} className="aspect-[16/9] w-full" iconClassName="size-6" />
      <div className="space-y-2 p-3">
        <div className="flex items-start justify-between gap-2">
          <div className="text-[15px] font-semibold leading-snug">{r.name}</div>
          <StatusBadge status={r.status} kind={r.kind} className="shrink-0" />
        </div>
        <div className="text-xs text-muted-foreground">
          {[r.subtitle, r.budget].filter(Boolean).join("・") || "尚未填寫資訊"}
        </div>
        <div className="flex gap-2 pt-1">
          <Button asChild size="sm" className="h-8 flex-1 text-primary-foreground!">
            <Link href={r.href}>
              查看詳情
              <ChevronRight />
            </Link>
          </Button>
          {r.directionsUrl ? (
            <Button asChild size="sm" variant="outline" className="h-8 text-foreground!" aria-label="Google Maps 導航">
              <a href={r.directionsUrl} target="_blank" rel="noopener noreferrer">
                <Navigation />
                導航
              </a>
            </Button>
          ) : null}
          {r.sourceUrl ? (
            <Button asChild size="sm" variant="ghost" className="h-8 px-2 text-muted-foreground!" aria-label={r.sourceLabel ?? "影片"}>
              <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer">
                <Clapperboard />
              </a>
            </Button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

/** 圖例：圖示＝種類、顏色＝收藏狀態 */
function MapLegend({ kind }: { kind?: PlaceKind }) {
  const [open, setOpen] = useState(false);
  const kinds = kind ? [kind] : (Object.keys(PLACE_KIND_META) as PlaceKind[]);
  return (
    <div className="absolute bottom-3 left-3 z-[500] max-w-[calc(100%-1.5rem)]">
      {open ? (
        <div className="space-y-2 rounded-xl bg-card/95 p-3 text-xs shadow-md backdrop-blur">
          <div className="flex items-center justify-between gap-4">
            <span className="font-medium">圖例</span>
            <button type="button" onClick={() => setOpen(false)} aria-label="收合圖例" className="text-muted-foreground">
              <X className="size-3.5" />
            </button>
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {kinds.map((k) => (
              <span key={k} className="inline-flex items-center gap-1">
                <PlaceKindIcon kind={k} className="size-3.5" />
                {PLACE_KIND_META[k].label}
              </span>
            ))}
          </div>
          <div className="flex flex-wrap gap-x-3 gap-y-1">
            {RESTAURANT_STATUSES.map((s) => (
              <span key={s} className="inline-flex items-center gap-1">
                <span className="size-2.5 rounded-full" style={{ backgroundColor: STATUS_MARKER_COLOR[s] }} />
                {kind ? statusLabel(s, kind) : [...new Set([statusLabel(s), statusLabel(s, "attraction")])].join("／")}
              </span>
            ))}
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-full bg-card/95 px-3 py-1.5 text-xs font-medium shadow-md backdrop-blur"
        >
          {kinds.map((k) => (
            <PlaceKindIcon key={k} kind={k} className="size-3.5" />
          ))}
          圖例
        </button>
      )}
    </div>
  );
}

export function MapExplorer({
  restaurants,
  filterKey,
  unvisitedOnly,
  kind,
}: {
  restaurants: MapRestaurant[];
  /** 篩選條件（改變時重新縮放地圖） */
  filterKey: string;
  unvisitedOnly: boolean;
  /** 目前分頁（只看餐廳／景點）；未指定＝全部 */
  kind?: PlaceKind;
}) {
  const unit = kind === "restaurant" ? "間" : "個";
  const noun = kind ? PLACE_KIND_META[kind].label : "收藏";
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"map" | "list">("map");
  const itemRefs = useRef(new Map<string, HTMLLIElement>());

  const located = useMemo(() => restaurants.filter((r) => r.lat !== null && r.lng !== null), [restaurants]);
  const unlocated = useMemo(() => restaurants.filter((r) => r.lat === null || r.lng === null), [restaurants]);
  const markers: MapMarkerData[] = useMemo(
    () => located.map((r) => ({
        id: r.id,
        lat: r.lat!,
        lng: r.lng!,
        title: r.name,
        color: STATUS_MARKER_COLOR[r.status],
        kind: r.kind,
      })),
    [located],
  );
  const byId = useMemo(() => new Map(restaurants.map((r) => [r.id, r])), [restaurants]);
  const selected = selectedId ? byId.get(selectedId) ?? null : null;

  // 篩選後原本選取的餐廳不在結果中時，取消選取
  const [prevKey, setPrevKey] = useState(filterKey);
  if (prevKey !== filterKey) {
    setPrevKey(filterKey);
    if (selectedId && !byId.has(selectedId)) setSelectedId(null);
  }

  // 從地圖點選時，列表捲動到對應項目（桌面版）
  useEffect(() => {
    if (!selectedId) return;
    itemRefs.current.get(selectedId)?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [selectedId]);

  function toggleUnvisited() {
    const next = new URLSearchParams(params.toString());
    if (unvisitedOnly) next.delete("visited");
    else {
      next.set("visited", "no");
      next.delete("status");
    }
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  const list = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between gap-2 border-b px-4 py-2.5 text-sm">
        <span className="text-muted-foreground">
          地圖上 {located.length} {unit}{unlocated.length ? `・未設定位置 ${unlocated.length} ${unit}` : ""}
        </span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {restaurants.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">沒有符合條件的{noun}</p>
        ) : null}
        <ul className="divide-y">
          {located.map((r) => (
            <li
              key={r.id}
              ref={(el) => {
                if (el) itemRefs.current.set(r.id, el);
                else itemRefs.current.delete(r.id);
              }}
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedId(r.id);
                  setMobileView("map");
                }}
                aria-pressed={selectedId === r.id}
                className={cn(
                  "flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-accent/40",
                  selectedId === r.id && "bg-sidebar-active",
                )}
              >
                <span
                  className="flex size-6 shrink-0 items-center justify-center rounded-full text-white"
                  style={{ backgroundColor: STATUS_MARKER_COLOR[r.status] }}
                  title={`${PLACE_KIND_META[r.kind].label}・${statusLabel(r.status, r.kind)}`}
                >
                  <PlaceKindIcon kind={r.kind} className="size-3.5" strokeWidth={2.4} />
                </span>
                <CoverImage src={r.coverUrl} alt={r.name} kind={r.kind} className="size-12 shrink-0 rounded-lg" iconClassName="size-4" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{r.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {[r.subtitle, r.budget].filter(Boolean).join("・") || "尚未填寫資訊"}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {unlocated.length ? (
          <div className="border-t bg-muted/30">
            <p className="flex items-center gap-1.5 px-4 pb-1 pt-3 text-xs font-medium text-[#8a6326]">
              <MapPinOff className="size-3.5" />
              尚未設定位置（不會顯示在地圖上）
            </p>
            <ul className="divide-y">
              {unlocated.map((r) => (
                <li key={r.id} className="flex items-center gap-3 px-4 py-2.5">
                  <Link href={r.href} className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">{r.name}</span>
                    <span className="block truncate text-xs text-muted-foreground">{r.subtitle || "尚未填寫地區"}</span>
                  </Link>
                  <Button asChild variant="outline" size="sm" className="h-8 shrink-0">
                    <Link href={r.editHref}>補充位置</Link>
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </div>
  );

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-2">
        <Button
          variant={unvisitedOnly ? "default" : "outline"}
          size="sm"
          onClick={toggleUnvisited}
          aria-pressed={unvisitedOnly}
          disabled={pending}
        >
          <Sparkles />
          {kind === "restaurant" ? "只看還沒吃過" : "只看還沒去過"}
        </Button>
        <div className="ml-auto flex rounded-md border bg-card p-0.5 lg:hidden" role="group" aria-label="切換地圖或列表">
          <Button
            variant="ghost"
            size="sm"
            className={cn("h-8", mobileView === "map" && "bg-muted")}
            aria-pressed={mobileView === "map"}
            onClick={() => setMobileView("map")}
          >
            <MapIcon />
            地圖
          </Button>
          <Button
            variant="ghost"
            size="sm"
            className={cn("h-8", mobileView === "list" && "bg-muted")}
            aria-pressed={mobileView === "list"}
            onClick={() => setMobileView("list")}
          >
            <List />
            列表
          </Button>
        </div>
      </div>

      <div className="grid h-[calc(100dvh-17rem)] min-h-[420px] overflow-hidden rounded-2xl border bg-card md:h-[calc(100dvh-15rem)] lg:grid-cols-[360px_1fr]">
        <aside className={cn("min-h-0 border-r", mobileView === "list" ? "block" : "hidden", "lg:block")}>{list}</aside>
        <div className={cn("relative min-h-0", mobileView === "map" ? "block" : "hidden", "lg:block")}>
          <RestaurantMap
            markers={markers}
            selectedId={selectedId}
            onSelect={setSelectedId}
            fitKey={filterKey}
            showLocate
            renderPopup={(id) => {
              const r = byId.get(id);
              return r ? <PopupCard r={r} /> : null;
            }}
            className="size-full"
          />
          {markers.length ? <MapLegend kind={kind} /> : null}
          {markers.length === 0 ? (
            <div className="pointer-events-none absolute inset-x-0 top-4 z-[500] flex justify-center px-4">
              <p className="pointer-events-auto rounded-full bg-card px-4 py-2 text-sm shadow-md">
                {restaurants.length ? `符合條件的${noun}都還沒設定位置` : `沒有符合條件的${noun}`}
              </p>
            </div>
          ) : null}
        </div>
      </div>

      {/* 螢幕閱讀器：目前選取的收藏 */}
      <p className="sr-only" aria-live="polite">
        {selected ? `已選取 ${selected.name}` : ""}
      </p>
    </div>
  );
}
