import type { Metadata } from "next";
import Link from "next/link";
import {
  CalendarCheck,
  ChevronRight,
  Heart,
  MapPinned,
  Plus,
  Sparkles,
  UserPlus,
  UtensilsCrossed,
  Users,
} from "lucide-react";

import { CoverImage } from "@/components/common/cover-image";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { RealtimeRefresh } from "@/components/common/realtime-refresh";
import { UserAvatar } from "@/components/layout/user-avatar";
import { StatusBadge } from "@/components/restaurants/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { RestaurantStatus } from "@/lib/constants/restaurant";
import {
  getDashboardStats,
  getRecentActivity,
  getRecentRestaurants,
  type ActivityItem,
} from "@/lib/data/dashboard";
import { getRegionCounts } from "@/lib/data/restaurants";
import { getWorkspaceMembers } from "@/lib/data/workspaces";
import { formatDateTime, formatRegion } from "@/lib/format";
import { STORAGE_BUCKETS } from "@/lib/images/constants";
import { routes } from "@/lib/routes";
import { resolveCoverUrl } from "@/lib/source-links";
import { signPaths } from "@/lib/storage/server";
import { requireWorkspace } from "@/lib/workspace/page-context";

export const metadata: Metadata = { title: "Dashboard" };

const statTiles = [
  { key: "total", label: "收藏總數", icon: Heart, tone: "text-primary bg-sidebar-active", query: "" },
  { key: "want", label: "想去",  icon: Sparkles, tone: "text-[#8a6326] bg-status-want/15", query: "?visited=no" },
  { key: "visited", label: "去過",  icon: CalendarCheck, tone: "text-[#3f6b5f] bg-status-visited/15", query: "?visited=yes" },
  { key: "members", label: "成員", icon: Users, tone: "text-accent-foreground bg-accent", query: null },
] as const;

export default async function DashboardPage({ params }: PageProps<"/w/[workspaceId]">) {
  const { workspaceId } = await params;
  const ctx = await requireWorkspace(workspaceId);

  const addButton = (
    <Button asChild className="hidden md:inline-flex">
      <Link href={routes.newRestaurant(workspaceId)}>
        <Plus />
        新增收藏
      </Link>
    </Button>
  );

  if (ctx.preview) {
    return (
      <div className="space-y-6">
        <PageHeader title={ctx.workspace.name} description="這個空間的收藏概況" actions={addButton} />
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {statTiles.map(({ key, label, icon: Icon, tone }) => (
            <div key={key} className="rounded-2xl border bg-card p-4">
              <div className={`mb-3 flex size-9 items-center justify-center rounded-lg ${tone}`}>
                <Icon className="size-[18px]" />
              </div>
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-0.5 text-2xl font-semibold text-muted-foreground/60">—</p>
            </div>
          ))}
        </section>
        <EmptyState icon={UtensilsCrossed} title="預覽模式" description="設定 Supabase 後即可開始收藏。" />
      </div>
    );
  }

  const [stats, members, recent, activity, regions] = await Promise.all([
    getDashboardStats(workspaceId),
    getWorkspaceMembers(workspaceId),
    getRecentRestaurants(workspaceId),
    getRecentActivity(workspaceId),
    getRegionCounts(workspaceId),
  ]);
  const covers = await signPaths(STORAGE_BUCKETS.media, recent.map((r) => r.coverImagePath));
  const values: Record<string, number> = { ...stats, members: members.length };
  const cityStats = regions.groups.flatMap((g) => g.cities).sort((a, b) => b.count - a.count).slice(0, 8);
  const maxCity = Math.max(1, ...cityStats.map((c) => c.count));
  const detailHref = (id: string) => `${routes.restaurants(workspaceId)}/${id}`;

  return (
    <div className="space-y-6">
      <RealtimeRefresh workspaceId={workspaceId} tables={["restaurants", "restaurant_visits"]} />
      <PageHeader title={ctx.workspace.name} description={ctx.workspace.description ?? "這個空間的收藏概況"} actions={addButton} />

      <Link href={routes.members(workspaceId)} className="flex items-center gap-3 rounded-2xl border bg-card px-4 py-3 hover:bg-card/70">
        <div className="flex -space-x-2">
          {members.slice(0, 6).map((m) => (
            <UserAvatar key={m.id} name={m.displayName} src={m.avatarUrl} className="size-8 ring-2 ring-card" />
          ))}
        </div>
        <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
          {members.slice(0, 3).map((m) => m.displayName).join("、")}
          {members.length > 3 ? ` 等 ${members.length} 人` : ""}
        </span>
        <span className="hidden items-center gap-1 text-sm text-primary sm:flex">
          <UserPlus className="size-4" />
          邀請朋友
        </span>
      </Link>

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {statTiles.map(({ key, label, icon: Icon, tone, query }) => {
          const inner = (
            <>
              <div className={`mb-3 flex size-9 items-center justify-center rounded-lg ${tone}`}>
                <Icon className="size-[18px]" />
              </div>
              <p className="text-sm text-muted-foreground">{label}</p>
              <p className="mt-0.5 text-2xl font-semibold tabular-nums">{values[key]}</p>
            </>
          );
          const href = query === null ? routes.members(workspaceId) : `${routes.restaurants(workspaceId)}${query}`;
          return (
            <Link key={key} href={href} className="rounded-2xl border bg-card p-4 transition-shadow hover:shadow-md">
              {inner}
            </Link>
          );
        })}
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle>最近新增的收藏</CardTitle>
            {recent.length ? (
              <Link href={routes.restaurants(workspaceId)} className="flex items-center text-sm text-primary hover:underline">
                全部 <ChevronRight className="size-4" />
              </Link>
            ) : null}
          </CardHeader>
          <CardContent>
            {recent.length === 0 ? (
              <EmptyState
                illustration="collection"
                title="還沒有任何收藏"
                description="貼上一則 IG Reels，開始收藏想去的餐廳和景點。"
                className="border-0 bg-transparent py-8"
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
              <ul className="grid gap-3 sm:grid-cols-2">
                {recent.map((r) => (
                  <li key={r.id}>
                    <Link href={detailHref(r.id)} className="flex items-center gap-3 rounded-xl p-2 hover:bg-accent/40">
                      <CoverImage src={resolveCoverUrl(r.coverImagePath, r.sourceUrl, covers)} alt={r.name} kind={r.kind} className="size-14 shrink-0 rounded-lg" iconClassName="size-5" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate font-medium">{r.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {[formatRegion(r.city, r.district), r.creatorName ? `${r.creatorName} 收藏` : null].filter(Boolean).join("・")}
                        </p>
                        <StatusBadge status={r.status as RestaurantStatus} kind={r.kind} className="mt-1" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>各縣市收藏</CardTitle>
              <Link href={routes.regions(workspaceId)} className="flex items-center text-sm text-primary hover:underline">
                地區 <ChevronRight className="size-4" />
              </Link>
            </CardHeader>
            <CardContent>
              {cityStats.length === 0 ? (
                <EmptyState icon={MapPinned} title="尚無資料" className="border-0 bg-transparent py-6" />
              ) : (
                <ul className="space-y-2.5">
                  {cityStats.map((c) => (
                    <li key={c.city}>
                      <Link href={`${routes.restaurants(workspaceId)}?city=${encodeURIComponent(c.city)}`} className="block space-y-1 hover:opacity-80">
                        <div className="flex justify-between text-sm">
                          <span>{c.city}</span>
                          <span className="tabular-nums text-muted-foreground">{c.count}</span>
                        </div>
                        <div className="h-2 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary/70" style={{ width: `${(c.count / maxCity) * 100}%` }} />
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>最近成員活動</CardTitle>
            </CardHeader>
            <CardContent>
              {activity.length === 0 ? (
                <EmptyState icon={Users} title="尚無活動" className="border-0 bg-transparent py-6" />
              ) : (
                <ul className="space-y-3">
                  {activity.map((a) => (
                    <ActivityRow key={a.id} item={a} href={a.targetId ? detailHref(a.targetId) : undefined} />
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function ActivityRow({ item, href }: { item: ActivityItem; href?: string }) {
  const verb =
    item.kind === "restaurant_added" ? "收藏了" : item.kind === "visit_added" ? "去過並留下紀錄：" : "加入了空間";
  return (
    <li className="flex gap-3 text-sm">
      <UserAvatar name={item.actorName} className="size-7" />
      <div className="min-w-0 flex-1">
        <p className="leading-snug">
          <span className="font-medium">{item.actorName}</span> {verb}
          {item.targetName ? (
            href ? (
              <Link href={href} className="ml-0.5 text-primary hover:underline">{item.targetName}</Link>
            ) : (
              <span className="ml-0.5">{item.targetName}</span>
            )
          ) : null}
        </p>
        <p className="text-xs text-muted-foreground">{formatDateTime(item.at)}</p>
      </div>
    </li>
  );
}
