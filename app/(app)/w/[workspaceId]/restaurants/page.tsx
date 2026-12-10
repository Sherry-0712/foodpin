import type { Metadata } from "next";
import Link from "next/link";
import { Map as MapIcon, Plus, SearchX, UtensilsCrossed } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { NoticeToast } from "@/components/common/notice-toast";
import { PageHeader } from "@/components/common/page-header";
import { RealtimeRefresh } from "@/components/common/realtime-refresh";
import { RestaurantCard } from "@/components/restaurants/restaurant-card";
import { RestaurantFilters } from "@/components/restaurants/restaurant-filters";
import { RestaurantRow } from "@/components/restaurants/restaurant-row";
import { Button } from "@/components/ui/button";
import { getFilterOptions, getWorkspaceTags, listRestaurants, RESTAURANT_LIST_LIMIT } from "@/lib/data/restaurants";
import { getWorkspaceMembers } from "@/lib/data/workspaces";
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

  const addButton = (
    <Button asChild className="hidden md:inline-flex">
      <Link href={routes.newRestaurant(workspaceId)}>
        <Plus />
        新增餐廳
      </Link>
    </Button>
  );

  if (ctx.preview) {
    return (
      <div className="space-y-5">
        <PageHeader title="我的收藏" description="這個空間所有成員共同收藏的餐廳" actions={addButton} />
        <EmptyState icon={UtensilsCrossed} title="預覽模式" description="設定 Supabase 後即可收藏餐廳。" />
      </div>
    );
  }

  const filters = parseFilters(sp);
  const view = parseView(sp);
  const [{ items, truncated }, options, tags, members] = await Promise.all([
    listRestaurants(workspaceId, filters),
    getFilterOptions(workspaceId),
    getWorkspaceTags(workspaceId),
    getWorkspaceMembers(workspaceId),
  ]);
  const covers = await signPaths(STORAGE_BUCKETS.media, items.map((r) => r.coverImagePath));
  const isFiltered = Boolean(filters.q) || activeFilterCount(filters) > 0;
  const total = options.cities.length || items.length || isFiltered ? null : 0;
  const detailHref = (id: string) => `${routes.restaurants(workspaceId)}/${id}`;
  const { sort: _sort, ...filterOnly } = filters;
  void _sort;
  const mapQuery = filtersToSearchParams(filterOnly).toString();

  return (
    <div className="space-y-5">
      <NoticeToast />
      <RealtimeRefresh workspaceId={workspaceId} tables={["restaurants", "restaurant_tags"]} />
      <PageHeader
        title="我的收藏"
        description={isFiltered ? `找到 ${items.length} 間餐廳` : `共 ${items.length} 間餐廳`}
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
          icon={UtensilsCrossed}
          title="還沒有收藏任何餐廳"
          description="貼上一則 IG Reels 或輸入店名，新增後所有成員都能立即看到。"
          action={
            <Button asChild>
              <Link href={routes.newRestaurant(workspaceId)}>
                <Plus />
                新增第一間餐廳
              </Link>
            </Button>
          }
        />
      ) : (
        <>
          <RestaurantFilters
            filters={filters}
            view={view}
            options={options}
            tags={tags}
            members={members.map((m) => ({ userId: m.userId, displayName: m.displayName }))}
          />

          {items.length === 0 ? (
            <EmptyState icon={SearchX} title="沒有符合條件的餐廳" description="試試其他關鍵字，或清除部分篩選條件。" />
          ) : view === "list" ? (
            <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
              {items.map((r) => (
                <RestaurantRow key={r.id} restaurant={r} href={detailHref(r.id)} coverUrl={resolveCoverUrl(r.coverImagePath, r.sourceUrl, covers)} />
              ))}
            </ul>
          ) : (
            <ul className="grid grid-cols-1 gap-4 min-[480px]:grid-cols-2 lg:grid-cols-3">
              {items.map((r) => (
                <li key={r.id}>
                  <RestaurantCard restaurant={r} href={detailHref(r.id)} coverUrl={resolveCoverUrl(r.coverImagePath, r.sourceUrl, covers)} />
                </li>
              ))}
            </ul>
          )}
          {truncated ? (
            <p className="text-center text-xs text-muted-foreground">只顯示前 {RESTAURANT_LIST_LIMIT} 間，請用搜尋或篩選縮小範圍。</p>
          ) : null}
        </>
      )}
    </div>
  );
}
