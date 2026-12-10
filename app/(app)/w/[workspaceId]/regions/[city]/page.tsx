import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ChevronRight, List, Map as MapIcon } from "lucide-react";

import { PageHeader } from "@/components/common/page-header";
import { Button } from "@/components/ui/button";
import { getDistrictCounts } from "@/lib/data/restaurants";
import { isRegionGroup, OTHER_CITIES_GROUP } from "@/lib/constants/regions";
import { routes } from "@/lib/routes";
import { requireWorkspace } from "@/lib/workspace/page-context";

export const metadata: Metadata = { title: "地區分類" };

export default async function RegionCityPage({ params }: PageProps<"/w/[workspaceId]/regions/[city]">) {
  const { workspaceId, city: rawCity } = await params;
  const group = decodeURIComponent(rawCity).replace(/臺/g, "台");
  if (!isRegionGroup(group)) notFound();
  const ctx = await requireWorkspace(workspaceId);
  if (ctx.preview) notFound();

  const districts = await getDistrictCounts(workspaceId, group);
  const total = districts.reduce((s, d) => s + d.count, 0);
  const isOther = group === OTHER_CITIES_GROUP;

  const listHref = (city: string, district?: string | null) => {
    const sp = new URLSearchParams({ city });
    if (district) sp.set("district", district);
    return `${routes.restaurants(workspaceId)}?${sp}`;
  };
  const mapHref = (city: string, district?: string | null) => {
    const sp = new URLSearchParams({ city });
    if (district) sp.set("district", district);
    return `${routes.map(workspaceId)}?${sp}`;
  };

  return (
    <div className="space-y-5">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link href={routes.regions(workspaceId)}>
          <ArrowLeft />
          地區分類
        </Link>
      </Button>
      <PageHeader
        title={group}
        description={`共 ${total} 間餐廳`}
        actions={
          <>
            <Button asChild variant="outline">
              <Link href={listHref(group)}>
                <List />
                看全部
              </Link>
            </Button>
            <Button asChild>
              <Link href={mapHref(group)}>
                <MapIcon />
                在地圖上看
              </Link>
            </Button>
          </>
        }
      />

      {districts.length === 0 ? (
        <p className="rounded-2xl border border-dashed p-8 text-center text-sm text-muted-foreground">這個地區還沒有收藏</p>
      ) : (
        <ul className="divide-y overflow-hidden rounded-2xl border bg-card">
          {districts.map((d) => {
            const label = isOther ? `${d.city}${d.district ? ` ${d.district}` : ""}` : (d.district ?? "未填寫行政區");
            return (
              <li key={`${d.city}-${d.district ?? ""}`} className="flex items-center gap-2 pr-2">
                <Link href={listHref(d.city, d.district)} className="flex flex-1 items-center justify-between gap-3 px-4 py-3.5 hover:bg-accent/40">
                  <span className={d.district ? "font-medium" : "text-muted-foreground"}>{label}</span>
                  <span className="flex items-center gap-2 text-sm text-muted-foreground">
                    <span className="tabular-nums">{d.count} 間</span>
                    <ChevronRight className="size-4" />
                  </span>
                </Link>
                <Button asChild variant="ghost" size="icon" className="size-9 shrink-0" aria-label={`在地圖上看${label}`}>
                  <Link href={mapHref(d.city, d.district)}>
                    <MapIcon />
                  </Link>
                </Button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
