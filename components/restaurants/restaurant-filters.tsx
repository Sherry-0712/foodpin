"use client";

import { LayoutGrid, List, Loader2, Search, SlidersHorizontal, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { MAIN_CITIES, OTHER_CITIES_GROUP } from "@/lib/constants/regions";
import { PLACE_KIND_META, RESTAURANT_STATUSES, statusLabel } from "@/lib/constants/restaurant";
import type { FilterOptions, TagRef } from "@/lib/data/restaurants";
import {
  activeFilterCount,
  BUDGET_OPTIONS,
  SORT_OPTIONS,
  VISITED_OPTIONS,
  type RestaurantFilters as Filters,
  type ViewMode,
} from "@/lib/restaurants/filters";
import { cn } from "@/lib/utils";

export type FilterMember = { userId: string; displayName: string };

const FILTER_KEYS = ["city", "district", "cuisine", "mrt", "budget", "status", "visited", "tag", "creator"] as const;

/**
 * 搜尋、排序、篩選都寫在網址參數。
 * 好處：可以分享連結、重新整理不會遺失，地圖頁也能讀取相同條件。
 */
export function RestaurantFilters({
  filters,
  view,
  options,
  tags,
  members,
  showViewToggle = true,
  showSort = true,
}: {
  filters: Filters;
  view?: ViewMode;
  options: FilterOptions;
  tags: TagRef[];
  members: FilterMember[];
  showViewToggle?: boolean;
  showSort?: boolean;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [q, setQ] = useState(filters.q ?? "");
  const [sheetOpen, setSheetOpen] = useState(false);
  const debounce = useRef<ReturnType<typeof setTimeout> | null>(null);

  function update(changes: Record<string, string | undefined>) {
    const next = new URLSearchParams(params.toString());
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v);
      else next.delete(k);
    }
    next.delete("notice");
    const qs = next.toString();
    startTransition(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  }

  // 搜尋：停止輸入 350ms 後才更新網址
  function onSearch(value: string) {
    setQ(value);
    if (debounce.current) clearTimeout(debounce.current);
    debounce.current = setTimeout(() => update({ q: value.trim() || undefined }), 350);
  }
  useEffect(() => () => { if (debounce.current) clearTimeout(debounce.current); }, []);

  const count = activeFilterCount(filters);
  const kind = filters.kind;
  const typeLabel = kind ? PLACE_KIND_META[kind].typeLabel : "類型";
  const typeOptions = kind ? options.cuisinesByKind[kind] : options.cuisines;
  const cityChoices = [
    ...MAIN_CITIES.filter((c) => options.cities.includes(c)),
    ...(options.cities.some((c) => !(MAIN_CITIES as readonly string[]).includes(c)) ? [OTHER_CITIES_GROUP] : []),
    // 篩選中的值不在選項裡時（例如資料剛被刪除）仍保留顯示
    ...(filters.city && !options.cities.includes(filters.city) && filters.city !== OTHER_CITIES_GROUP ? [filters.city] : []),
  ];
  const districtChoices = filters.city && filters.city !== OTHER_CITIES_GROUP ? options.districtsByCity[filters.city] ?? [] : [];

  const chips: { key: string; label: string }[] = [];
  if (filters.city) chips.push({ key: "city", label: filters.city });
  if (filters.district) chips.push({ key: "district", label: filters.district });
  if (filters.cuisine) chips.push({ key: "cuisine", label: filters.cuisine });
  if (filters.mrt) chips.push({ key: "mrt", label: `捷運${filters.mrt}` });
  if (filters.budget) chips.push({ key: "budget", label: BUDGET_OPTIONS[filters.budget] });
  if (filters.status) chips.push({ key: "status", label: statusLabel(filters.status, kind) });
  if (filters.visited) chips.push({ key: "visited", label: VISITED_OPTIONS[filters.visited] });
  if (filters.tag) chips.push({ key: "tag", label: `#${tags.find((t) => t.id === filters.tag)?.name ?? "標籤"}` });
  if (filters.creator) chips.push({ key: "creator", label: `${members.find((m) => m.userId === filters.creator)?.displayName ?? "成員"} 收藏` });

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            type="search"
            value={q}
            onChange={(e) => onSearch(e.target.value)}
            placeholder="搜尋名稱、地址、捷運站、類型…"
            aria-label="搜尋收藏"
            className="pl-9"
            maxLength={50}
          />
          {pending ? <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" /> : null}
        </div>

        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" className="relative shrink-0 px-3" aria-label="篩選">
              <SlidersHorizontal />
              <span className="hidden sm:inline">篩選</span>
              {count ? (
                <span className="absolute -right-1.5 -top-1.5 flex size-5 items-center justify-center rounded-full bg-primary text-[11px] text-primary-foreground">
                  {count}
                </span>
              ) : null}
            </Button>
          </SheetTrigger>
          <SheetContent side="bottom" className="md:inset-x-auto md:right-6 md:bottom-6 md:w-[26rem] md:rounded-2xl md:border">
            <SheetHeader className="pb-0">
              <SheetTitle>篩選收藏</SheetTitle>
              <SheetDescription>條件會同步套用在列表與地圖。</SheetDescription>
            </SheetHeader>
            <div className="grid max-h-[60dvh] grid-cols-2 gap-3 overflow-y-auto px-4 pb-2">
              <FilterSelect label="縣市" value={filters.city} onChange={(v) => update({ city: v, district: undefined })}
                options={cityChoices.map((c) => [c, c])} />
              <FilterSelect label="行政區" value={filters.district} onChange={(v) => update({ district: v })}
                options={districtChoices.map((d) => [d, d])} disabled={!districtChoices.length}
                placeholder={filters.city ? "全部" : "請先選縣市"} />
              <FilterSelect label={typeLabel} value={filters.cuisine} onChange={(v) => update({ cuisine: v })}
                options={typeOptions.map((c) => [c, c])} />
              <FilterSelect label={kind === "attraction" ? "門票／費用" : kind === "restaurant" ? "預算" : "預算／費用"} value={filters.budget} onChange={(v) => update({ budget: v })}
                options={Object.entries(BUDGET_OPTIONS)} />
              <FilterSelect label="捷運站" value={filters.mrt} onChange={(v) => update({ mrt: v })}
                options={options.mrtStations.map((s) => [s, s])} />
              <FilterSelect label="造訪" value={filters.visited} onChange={(v) => update({ visited: v, status: undefined })}
                options={Object.entries(VISITED_OPTIONS)} />
              <FilterSelect label="收藏狀態" value={filters.status} onChange={(v) => update({ status: v, visited: undefined })}
                options={RESTAURANT_STATUSES.map((s) => [s, kind ? statusLabel(s, kind) : [...new Set([statusLabel(s), statusLabel(s, "attraction")])].join("／")])} />
              <FilterSelect label="標籤" value={filters.tag} onChange={(v) => update({ tag: v })}
                options={tags.map((t) => [t.id, t.name])} />
              <FilterSelect label="新增者" value={filters.creator} onChange={(v) => update({ creator: v })}
                options={members.map((m) => [m.userId, m.displayName])} className="col-span-2" />
            </div>
            <div className="flex gap-2 border-t px-4 py-3">
              <Button variant="ghost" className="flex-1" disabled={!count}
                onClick={() => update(Object.fromEntries(FILTER_KEYS.map((k) => [k, undefined])))}>
                清除全部
              </Button>
              <Button className="flex-1" onClick={() => setSheetOpen(false)}>完成</Button>
            </div>
          </SheetContent>
        </Sheet>

        {showViewToggle ? (
          <div className="hidden shrink-0 rounded-md border bg-card p-0.5 sm:flex" role="group" aria-label="檢視方式">
            <Button variant="ghost" size="sm" aria-pressed={view !== "list"} aria-label="卡片檢視"
              className={cn("h-8", view !== "list" && "bg-muted")} onClick={() => update({ view: undefined })}>
              <LayoutGrid />
            </Button>
            <Button variant="ghost" size="sm" aria-pressed={view === "list"} aria-label="列表檢視"
              className={cn("h-8", view === "list" && "bg-muted")} onClick={() => update({ view: "list" })}>
              <List />
            </Button>
          </div>
        ) : null}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {showSort ? (
          <NativeSelect
            aria-label="排序"
            value={filters.sort}
            onChange={(e) => update({ sort: e.target.value === "newest" ? undefined : e.target.value })}
            className="h-9 w-auto py-1 pr-8 text-sm md:text-sm"
          >
            {Object.entries(SORT_OPTIONS).map(([k, label]) => (
              <option key={k} value={k}>{label}</option>
            ))}
          </NativeSelect>
        ) : null}
        {showViewToggle ? (
          <Button variant="outline" size="sm" className="sm:hidden" onClick={() => update({ view: view === "list" ? undefined : "list" })}>
            {view === "list" ? <LayoutGrid /> : <List />}
            {view === "list" ? "卡片" : "列表"}
          </Button>
        ) : null}
        {chips.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => update(c.key === "city" ? { city: undefined, district: undefined } : { [c.key]: undefined })}
            className="inline-flex items-center gap-1 rounded-full bg-sidebar-active px-2.5 py-1 text-xs text-primary hover:bg-primary/15"
            aria-label={`移除篩選：${c.label}`}
          >
            {c.label}
            <X className="size-3" />
          </button>
        ))}
      </div>
    </div>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
  disabled,
  placeholder = "全部",
  className,
}: {
  label: string;
  value?: string;
  onChange: (value: string | undefined) => void;
  options: [string, string][];
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const id = `filter-${label}`;
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id} className="text-xs text-muted-foreground">{label}</Label>
      <NativeSelect id={id} value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} disabled={disabled}>
        <option value="">{placeholder}</option>
        {options.map(([v, l]) => (
          <option key={v} value={v}>{l}</option>
        ))}
        {value && !options.some(([v]) => v === value) ? <option value={value}>{value}</option> : null}
      </NativeSelect>
    </div>
  );
}
