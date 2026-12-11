import type { Metadata } from "next";
import Link from "next/link";
import { Map as MapIcon, Plus, UtensilsCrossed } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { NoticeToast } from "@/components/common/notice-toast";
import { PageHeader } from "@/components/common/page-header";
import { RealtimeRefresh } from "@/components/common/realtime-refresh";
import { KindTabs } from "@/components/restaurants/kind-tabs";
import { RestaurantFilters } from "@/components/restaurants/restaurant-filters";
import { SelectableRestaurantList } from "@/components/restaurants/selectable-restaurant-list";
import { Button } from "@/components/ui/button";
import { getFilterOptions, getWorkspaceTags, listRestaurants, RESTAURANT_LIST_LIMIT } from "@/lib/data/restaurants";
import { getMyWorkspaces, getWorkspaceMembers } from "@/lib/data/workspaces";
import { PLACE_KIND_META } from "@/lib/constants/restaurant";
import { STORAGE_BUCKETS } from "@/lib/images/constants";
import { activeFilterCount, filtersToSearchParams, parseFilters, parseView } from "@/lib/restaurants/filters";
import { routes } from "@/lib/routes";
import { resolveCoverUrl } from "@/lib/source-links";
import { signPaths } from "@/lib/storage/server";
import { requireWorkspace } from "@/lib/workspace/page-context";

export const metadata: Metadata = { title: "我的收藏" };

export default async function RestaurantsPage({ params, searchParams }: PageProps<"/w/[workspaceId]/restaurants">) {
  const { workspaceId } = await params;
  const ctx = await requireWorkspace(workspaceId);
  const sp = await searchParams;
  const filters = parseFilters(sp);
  const noun = filters.kind ? PLACE_KIND_META[filters.kind].label : "收藏";
  const newHref = filters.kind ? `${routes.newRestaurant(workspaceId)}?kind=${filters.kind}` : routes.newRestaurant(workspaceId);

  const addButton = (
    <Button asChild className="hidden md:inline-flex">
      <Link href={newHref}>
        <Plus />
        新增{noun}
      </Link>
    </Button>
  );

  if (ctx.preview) {
    return (
      <div className="space-y-5">
        <PageHeader title="我的收藏" description="這個空間所有成員共同收藏的餐廳與景點" actions={addButton} />
        <EmptyState icon={UtensilsCrossed} title="預覽模式" description="設定 Supabase 後即可收藏餐廳。" />
      </div>
    );
  }

  const view = parseView(sp);
  const [{ items, truncated }, options, tags, members, myWorkspaces] = await Promise.all([
    listRestaurants(workspaceId, filters),
    getFilterOptions(workspaceId),
    getWorkspaceTags(workspaceId),
    getWorkspaceMembers(workspaceId),
    getMyWorkspaces(),
  ]);
  const covers = await signPaths(STORAGE_BUCKETS.media, items.map((r) => r.coverImagePath));
  const isFiltered = Boolean(filters.q) || activeFilterCount(filters) > 0;
  const total = options.kindCounts.all || items.length || isFiltered ? null : 0;
  const unit = filters.kind === "attraction" ? "個景點" : filters.kind === "restaurant" ? "間餐廳" : "個收藏";
  const { sort: _sort, ...filterOnly } = filters;
  void _sort;
  const mapQuery = filtersToSearchParams(filterOnly).toString();

  return (
    <div className="space-y-5">
      <NoticeToast />
      <RealtimeRefresh workspaceId={workspaceId} tables={["restaurants", "restaurant_tags"]} />
      <PageHeader
        title="我的收藏"
        description={isFiltered ? `找到 ${items.length} ${unit}` : `共 ${items.length} ${unit}`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={`${routes.map(workspaceId)}${mapQuery ? `?${mapQuery}` : ""}`}>
                <MapIcon />
                在地圖上看
              </Link>
            </Button>
            {addButton}
          </>
        }
      />

      {total === 0 ? (
        <EmptyState
          illustration="collection"
          title="還沒有任何收藏"
          description="貼上一則 IG Reels 或輸入名稱，收藏餐廳或景點，新增後所有成員都能立即看到。"
          action={
            <Button asChild>
              <Link href={routes.newRestaurant(workspaceId)}>
                <Plus />
                新增第一個收藏
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <KindTabs current={filters.kind} counts={options.kindCounts} />
          <RestaurantFilters
            filters={filters}
            view={view}
            options={options}
            tags={tags}
            members={members.map((m) => ({ userId: m.userId, displayName: m.displayName }))}
          />

          {items.length === 0 ? (
            <EmptyState illustration="search" title={`沒有符合條件的${noun}`} description="試試其他關鍵字，或清除部分篩選條件。" />
          ) : (
            <SelectableRestaurantList
              items={items}
              coverUrls={Object.fromEntries(items.map((r) => [r.id, resolveCoverUrl(r.coverImagePath, r.sourceUrl, covers)]))}
              view={view}
              workspaceId={workspaceId}
              detailBase={routes.restaurants(workspaceId)}
              targets={myWorkspaces.filter((w) => w.id !== workspaceId).map((w) => ({ id: w.id, name: w.name }))}
            />
          )}
          {truncated ? (
            <p className="text-center text-xs text-muted-foreground">只顯示前 {RESTAURANT_LIST_LIMIT} 筆，請用搜尋或篩選縮小範圍。</p>
          ) : null}
        </>
      )}
    </div>
  );
}
