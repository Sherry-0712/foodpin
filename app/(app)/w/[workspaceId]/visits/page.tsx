import type { Metadata } from "next";
import Link from "next/link";
import { CalendarCheck, Heart } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { RealtimeRefresh } from "@/components/common/realtime-refresh";
import { Button } from "@/components/ui/button";
import { VisitCard } from "@/components/visits/visit-card";
import { firstParam } from "@/lib/auth/guards";
import { getWorkspaceVisits, WORKSPACE_VISITS_LIMIT, type Visit } from "@/lib/data/visits";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { summarizeRatings } from "@/lib/visits/summary";
import { requireWorkspace } from "@/lib/workspace/page-context";

export const metadata: Metadata = { title: "去過紀錄" };

function groupByMonth(visits: Visit[]) {
  const groups = new Map<string, Visit[]>();
  for (const v of visits) {
    const key = v.visitDate.slice(0, 7);
    groups.set(key, [...(groups.get(key) ?? []), v]);
  }
  return [...groups.entries()].map(([month, items]) => {
    const [y, m] = month.split("-");
    return { label: `${y} 年 ${Number(m)} 月`, items };
  });
}

export default async function VisitsPage({ params, searchParams }: PageProps<"/w/[workspaceId]/visits">) {
  const { workspaceId } = await params;
  const ctx = await requireWorkspace(workspaceId);

  if (ctx.preview) {
    return (
      <div className="space-y-5">
        <PageHeader title="去過紀錄" description="成員們的造訪日期、評分與心得" />
        <EmptyState icon={CalendarCheck} title="預覽模式" description="設定 Supabase 後即可留下紀錄。" />
      </div>
    );
  }

  const who = firstParam((await searchParams).who) === "me" ? "me" : "all";
  const visits = await getWorkspaceVisits(workspaceId, who === "me" ? { userId: ctx.userId } : {});
  const mineSummary = summarizeRatings(who === "me" ? visits : visits.filter((v) => v.userId === ctx.userId));
  const restaurantsVisited = new Set(visits.map((v) => v.restaurantId)).size;
  const tab = (value: "all" | "me", label: string) => (
    <Link
      href={value === "all" ? routes.visits(workspaceId) : `${routes.visits(workspaceId)}?who=me`}
      aria-current={who === value ? "page" : undefined}
      className={cn(
        "rounded-md px-3 py-1.5 text-sm transition-colors",
        who === value ? "bg-card font-medium shadow-xs" : "text-muted-foreground hover:text-foreground",
      )}
    >
      {label}
    </Link>
  );

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <RealtimeRefresh workspaceId={workspaceId} tables={["restaurant_visits"]} />
      <PageHeader title="去過紀錄" description="每位成員的紀錄分開保存，只有本人可以修改" />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav className="flex rounded-lg bg-muted p-1" aria-label="紀錄範圍">
          {tab("all", "所有成員")}
          {tab("me", "只看我的")}
        </nav>
        <p className="text-sm text-muted-foreground">
          {visits.length} 筆紀錄・{restaurantsVisited} 間餐廳
          {mineSummary.average !== null ? `・我的平均 ${mineSummary.average.toFixed(1)} 分` : ""}
        </p>
      </div>

      {visits.length === 0 ? (
        <EmptyState
          illustration="visits"
          title={who === "me" ? "你還沒有任何紀錄" : "還沒有任何紀錄"}
          description="到餐廳或景點頁面按「我吃過了／我去過了，寫紀錄」，記下日期、評分、心得和照片。"
          action={
            <Button asChild variant="outline">
              <Link href={`${routes.restaurants(workspaceId)}?visited=no`}>
                <Heart />
                看看還沒去過的收藏
              </Link>
            </Button>
          }
        />
      ) : (
        <div className="space-y-6">
          {groupByMonth(visits).map((group) => (
            <section key={group.label} className="space-y-3">
              <h2 className="sticky top-14 z-10 -mx-1 bg-background/90 px-1 py-1 text-sm font-semibold text-muted-foreground backdrop-blur md:top-0">
                {group.label}
              </h2>
              <ul className="space-y-3">
                {group.items.map((v) => (
                  <li key={v.id}>
                    <VisitCard
                      visit={v}
                      workspaceId={workspaceId}
                      currentUserId={ctx.userId}
                      restaurantName={v.restaurantName ?? "收藏"}
                      kind={v.restaurantKind}
                      restaurantHref={`${routes.restaurants(workspaceId)}/${v.restaurantId}`}
                    />
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {visits.length >= WORKSPACE_VISITS_LIMIT ? (
            <p className="text-center text-xs text-muted-foreground">只顯示最近 {WORKSPACE_VISITS_LIMIT} 筆紀錄</p>
          ) : null}
        </div>
      )}
    </div>
  );
}
