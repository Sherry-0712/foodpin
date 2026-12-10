import type { Metadata } from "next";
import Link from "next/link";
import { ChevronRight, MapPinned } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { getRegionCounts } from "@/lib/data/restaurants";
import { MAIN_CITIES, OTHER_CITIES_GROUP } from "@/lib/constants/regions";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { requireWorkspace } from "@/lib/workspace/page-context";

export const metadata: Metadata = { title: "地區分類" };

export default async function RegionsPage({ params }: PageProps<"/w/[workspaceId]/regions">) {
  const { workspaceId } = await params;
  const ctx = await requireWorkspace(workspaceId);

  const { groups, unassigned } = ctx.preview
    ? { groups: [...MAIN_CITIES, OTHER_CITIES_GROUP].map((group) => ({ group, count: 0, cities: [] })), unassigned: 0 }
    : await getRegionCounts(workspaceId);
  const total = groups.reduce((s, g) => s + g.count, 0) + unassigned;

  return (
    <div className="space-y-5">
      <PageHeader title="地區分類" description="依縣市與行政區瀏覽收藏，數量依實際收藏即時計算。" />

      {!ctx.preview && total === 0 ? (
        <EmptyState icon={MapPinned} title="還沒有收藏任何餐廳" description="新增餐廳時選擇縣市與行政區，就會出現在這裡。" />
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {groups.map(({ group, count, cities }) => {
            const empty = count === 0;
            const content = (
              <>
                <div className="min-w-0">
                  <p className="font-medium">{group}</p>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    <span className={cn("text-lg font-semibold tabular-nums", empty ? "text-muted-foreground/60" : "text-foreground")}>
                      {ctx.preview ? "—" : count}
                    </span>{" "}
                    間
                  </p>
                  {group === OTHER_CITIES_GROUP && cities.length ? (
                    <p className="mt-1 truncate text-xs text-muted-foreground">{cities.map((c) => c.city).join("、")}</p>
                  ) : null}
                </div>
                <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
              </>
            );
            return (
              <li key={group}>
                {empty ? (
                  <div className="flex items-center justify-between gap-2 rounded-2xl border border-dashed bg-card/50 p-4 opacity-70">
                    {content}
                  </div>
                ) : (
                  <Link
                    href={`${routes.regions(workspaceId)}/${encodeURIComponent(group)}`}
                    className="flex items-center justify-between gap-2 rounded-2xl border bg-card p-4 transition-shadow hover:shadow-md"
                  >
                    {content}
                  </Link>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {unassigned > 0 ? (
        <p className="text-center text-sm text-muted-foreground">
          另有 {unassigned} 間餐廳尚未填寫縣市，可以到{" "}
          <Link href={routes.restaurants(workspaceId)} className="text-primary hover:underline">我的收藏</Link> 編輯補上。
        </p>
      ) : null}
    </div>
  );
}
