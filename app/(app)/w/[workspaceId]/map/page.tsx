import type { Metadata } from "next";
import Link from "next/link";
import { List, Map as MapIcon } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { RealtimeRefresh } from "@/components/common/realtime-refresh";
import { MapExplorer, type MapRestaurant } from "@/components/map/map-explorer";
import { KindTabs } from "@/components/restaurants/kind-tabs";
import { RestaurantFilters } from "@/components/restaurants/restaurant-filters";
import { Button } from "@/components/ui/button";
import { getFilterOptions, getWorkspaceTags, listRestaurants } from "@/lib/data/restaurants";
import { getWorkspaceMembers } from "@/lib/data/workspaces";
import { formatCost, formatRegion } from "@/lib/format";
import { STORAGE_BUCKETS } from "@/lib/images/constants";
import { mapConfig } from "@/lib/maps/config";
import { getValidLatLng } from "@/lib/maps/navigation";
import { filtersToSearchParams, parseFilters } from "@/lib/restaurants/filters";
import { routes } from "@/lib/routes";
import { resolveCoverUrl, sourceLabel } from "@/lib/source-links";
import { signPaths } from "@/lib/storage/server";
import { requireWorkspace } from "@/lib/workspace/page-context";

export const metadata: Metadata = { title: "收藏地圖" };

/**
 * 美食地圖：與「我的收藏」使用同一個 listRestaurants 與同一組網址篩選條件，
 * 因此地圖和列表永遠顯示相同的資料。
 */
export default async function MapPage({ params, searchParams }: PageProps<"/w/[workspaceId]/map">) {
  const { workspaceId } = await params;
  const ctx = await requireWorkspace(workspaceId);

  if (ctx.preview) {
    return (
      <div className="space-y-5">
        <PageHeader title="收藏地圖" description="在地圖上查看這個空間的所有收藏" />
        <EmptyState icon={MapIcon} title="預覽模式" description="設定 Supabase 後即可在地圖上查看收藏。" className="min-h-[50dvh]" />
      </div>
    );
  }

  const filters = { ...parseFilters(await searchParams), sort: "name" as const };
  const [{ items }, options, tags, members] = await Promise.all([
    listRestaurants(workspaceId, filters),
    getFilterOptions(workspaceId),
    getWorkspaceTags(workspaceId),
    getWorkspaceMembers(workspaceId),
  ]);
  const covers = await signPaths(STORAGE_BUCKETS.media, items.map((r) => r.coverImagePath));

  const restaurants: MapRestaurant[] = items.map((r) => {
    const coords = getValidLatLng(r);
    const href = `${routes.restaurants(workspaceId)}/${r.id}`;
    return {
      id: r.id,
      kind: r.kind,
      name: r.name,
      lat: coords?.lat ?? null,
      lng: coords?.lng ?? null,
      status: r.status,
      subtitle: [formatRegion(r.city, r.district), r.cuisineType].filter(Boolean).join("・"),
      budget: formatCost(r.kind, r.budgetMin, r.budgetMax),
      coverUrl: resolveCoverUrl(r.coverImagePath, r.sourceUrl, covers),
      sourceUrl: r.sourceUrl,
      sourceLabel: sourceLabel(r.sourceUrl),
      directionsUrl: mapConfig.navigation.directionsUrl(r),
      href,
      editHref: `${href}/edit#latitude`,
    };
  });

  const { sort: _sort, ...filterOnly } = filters;
  void _sort;
  const filterKey = filtersToSearchParams(filterOnly).toString();

  return (
    <div className="space-y-4">
      <RealtimeRefresh workspaceId={workspaceId} tables={["restaurants", "restaurant_tags"]} />
      <PageHeader
        title="收藏地圖"
        description="刀叉是餐廳、相機是景點；顏色代表收藏狀態。篩選條件與「我的收藏」同步"
        actions={
          <Button asChild variant="outline">
            <Link href={`${routes.restaurants(workspaceId)}${filterKey ? `?${filterKey}` : ""}`}>
              <List />
              用列表看
            </Link>
          </Button>
        }
      />
      <KindTabs current={filters.kind} counts={options.kindCounts} />
      <RestaurantFilters
        filters={filters}
        options={options}
        tags={tags}
        members={members.map((m) => ({ userId: m.userId, displayName: m.displayName }))}
        showViewToggle={false}
        showSort={false}
      />
      <MapExplorer restaurants={restaurants} filterKey={filterKey} unvisitedOnly={filters.visited === "no"} kind={filters.kind} />
    </div>
  );
}
