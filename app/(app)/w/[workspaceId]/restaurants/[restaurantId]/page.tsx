import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Clapperboard,
  ExternalLink,
  MapPin,
  Navigation,
  Pencil,
  Clock,
  Tag,
  TrainFront,
  Wallet,
} from "lucide-react";

import { CoverImage } from "@/components/common/cover-image";
import { EMPTY_ILLUSTRATIONS } from "@/components/common/empty-state";
import { RestaurantMap } from "@/components/map/restaurant-map";
import { NoticeToast } from "@/components/common/notice-toast";
import { RealtimeRefresh } from "@/components/common/realtime-refresh";
import { CopyRestaurantButton } from "@/components/restaurants/copy-dialog";
import { DeleteRestaurantButton, StatusSelect } from "@/components/restaurants/restaurant-actions";
import { Button } from "@/components/ui/button";
import { RestaurantVisits } from "@/components/visits/restaurant-visits";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { getRestaurant } from "@/lib/data/restaurants";
import { getRestaurantVisits } from "@/lib/data/visits";
import { getMyWorkspaces } from "@/lib/data/workspaces";
import { formatCost, formatDate, formatRegion } from "@/lib/format";
import { STORAGE_BUCKETS } from "@/lib/images/constants";
import { mapConfig } from "@/lib/maps/config";
import { getValidLatLng } from "@/lib/maps/navigation";
import { PLACE_KIND_META, STATUS_MARKER_COLOR } from "@/lib/constants/restaurant";
import { PlaceKindIcon } from "@/components/restaurants/place-kind-icon";
import { routes } from "@/lib/routes";
import { sourceLabel, youtubeThumbnailUrl } from "@/lib/source-links";
import { signPath } from "@/lib/storage/server";
import { isValidWorkspaceId } from "@/lib/workspace/shell";
import { requireWorkspace } from "@/lib/workspace/page-context";

export const metadata: Metadata = { title: "收藏" };

export default async function RestaurantDetailPage({
  params,
}: PageProps<"/w/[workspaceId]/restaurants/[restaurantId]">) {
  const { workspaceId, restaurantId } = await params;
  const ctx = await requireWorkspace(workspaceId);
  if (ctx.preview || !isValidWorkspaceId(restaurantId)) notFound();

  const [r, visits, myWorkspaces] = await Promise.all([
    getRestaurant(workspaceId, restaurantId),
    getRestaurantVisits(workspaceId, restaurantId),
    getMyWorkspaces(),
  ]);
  if (!r) notFound();

  const coverUrl = (await signPath(STORAGE_BUCKETS.media, r.coverImagePath)) ?? youtubeThumbnailUrl(r.sourceUrl);
  const coords = getValidLatLng(r);
  const nav = mapConfig.navigation;
  const directionsUrl = nav.directionsUrl(r);
  const searchUrl = nav.searchUrl(r);
  const canDelete = ctx.role === "owner" || ctx.role === "admin";
  const editHref = `${routes.restaurants(workspaceId)}/${r.id}/edit`;
  const kindMeta = PLACE_KIND_META[r.kind];

  const info: { icon: typeof MapPin; label: string; value: string | null }[] = [
    { icon: MapPin, label: "地區", value: formatRegion(r.city, r.district) },
    { icon: MapPin, label: "地址", value: r.address },
    {
      icon: TrainFront,
      label: "捷運",
      value: r.nearestMrtStation
        ? [r.nearestMrtStation.endsWith("站") ? r.nearestMrtStation : `${r.nearestMrtStation}站`, r.mrtLine, r.walkingMinutes !== null ? `步行 ${r.walkingMinutes} 分鐘` : null]
            .filter(Boolean)
            .join("・")
        : null,
    },
    { icon: Tag, label: "類型", value: r.cuisineType },
    { icon: Wallet, label: r.kind === "attraction" ? "門票" : "預算", value: formatCost(r.kind, r.budgetMin, r.budgetMax) },
    ...(r.kind === "attraction" ? [{ icon: Clock, label: "停留", value: r.visitDuration }] : []),
    { icon: Clock, label: r.kind === "attraction" ? "開放" : "營業", value: r.openingHours },
  ];

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <NoticeToast />
      <RealtimeRefresh workspaceId={workspaceId} tables={["restaurants", "restaurant_tags", "restaurant_visits"]} />

      <div className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost" size="sm" className="-ml-2">
          <Link href={routes.restaurants(workspaceId)}>
            <ArrowLeft />
            我的收藏
          </Link>
        </Button>
        <div className="flex gap-1">
          <CopyRestaurantButton
            sourceWorkspaceId={workspaceId}
            restaurantId={r.id}
            name={r.name}
            targets={myWorkspaces.filter((w) => w.id !== workspaceId).map((w) => ({ id: w.id, name: w.name }))}
          />
          {canDelete ? <DeleteRestaurantButton workspaceId={workspaceId} restaurantId={r.id} name={r.name} /> : null}
          <Button asChild variant="outline">
            <Link href={editHref}>
              <Pencil />
              編輯
            </Link>
          </Button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border bg-card">
        <CoverImage src={coverUrl} alt={r.name} kind={r.kind} className="aspect-[16/9] w-full sm:aspect-[21/9]" iconClassName="size-12" />
        <div className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              <p className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <PlaceKindIcon kind={r.kind} className="size-3.5" />
                {kindMeta.label}
              </p>
              <h1 className="text-2xl font-semibold tracking-tight">{r.name}</h1>
              <p className="text-sm text-muted-foreground">
                {r.creatorName ? `${r.creatorName} 收藏於 ` : "收藏於 "}
                {formatDate(r.createdAt)}
              </p>
            </div>
            <StatusSelect workspaceId={workspaceId} restaurantId={r.id} status={r.status} kind={r.kind} />
          </div>

          {r.tags.length ? (
            <div className="flex flex-wrap gap-1.5">
              {r.tags.map((t) => (
                <Link
                  key={t.id}
                  href={`${routes.restaurants(workspaceId)}?tag=${t.id}`}
                  className="rounded-full px-2.5 py-1 text-xs text-white hover:opacity-90"
                  style={{ backgroundColor: t.color }}
                >
                  #{t.name}
                </Link>
              ))}
            </div>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {directionsUrl ? (
              <Button asChild>
                <a href={directionsUrl} target="_blank" rel="noopener noreferrer">
                  <Navigation />
                  Google Maps 導航
                </a>
              </Button>
            ) : null}
            {searchUrl ? (
              <Button asChild variant="outline">
                <a href={searchUrl} target="_blank" rel="noopener noreferrer">
                  <ExternalLink />
                  在 Google Maps 查看
                </a>
              </Button>
            ) : null}
            {r.sourceUrl ? (
              <Button asChild variant="outline">
                <a href={r.sourceUrl} target="_blank" rel="noopener noreferrer">
                  <Clapperboard />
                  看 {sourceLabel(r.sourceUrl)}
                </a>
              </Button>
            ) : null}
          </div>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-[1.2fr_1fr]">
        <Card>
          <CardHeader>
            <CardTitle>{kindMeta.label}資訊</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <dl className="space-y-3 text-sm">
              {info.map(({ icon: Icon, label, value }) => (
                <div key={label} className="flex gap-3">
                  <dt className="flex w-16 shrink-0 items-center gap-1.5 text-muted-foreground">
                    <Icon className="size-4" />
                    {label}
                  </dt>
                  <dd className={value ? "" : "text-muted-foreground/70"}>{value ?? "未填寫"}</dd>
                </div>
              ))}
            </dl>
            {r.description ? (
              <div className="space-y-1">
                <h3 className="text-sm font-medium">介紹</h3>
                <p className="whitespace-pre-line text-sm text-muted-foreground">{r.description}</p>
              </div>
            ) : null}
            {r.sharedNotes ? (
              <div className="space-y-1 rounded-xl bg-accent/50 p-3">
                <h3 className="text-sm font-medium">共同備註</h3>
                <p className="whitespace-pre-line text-sm">{r.sharedNotes}</p>
              </div>
            ) : null}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>位置</CardTitle>
          </CardHeader>
          <CardContent>
            {coords ? (
              <div className="space-y-3">
                <RestaurantMap
                  markers={[{ id: r.id, lat: coords.lat, lng: coords.lng, title: r.name, color: STATUS_MARKER_COLOR[r.status], kind: r.kind }]}
                  compact
                  className="aspect-[4/3] overflow-hidden rounded-xl border"
                />
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
                  <span>
                    {coords.lat.toFixed(5)}, {coords.lng.toFixed(5)}
                  </span>
                  <Link
                    href={r.city ? `${routes.map(workspaceId)}?city=${encodeURIComponent(r.city)}` : routes.map(workspaceId)}
                    className="text-primary hover:underline"
                  >
                    在地圖查看附近收藏
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-3 rounded-xl border border-dashed p-5 text-center">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={EMPTY_ILLUSTRATIONS.location} alt="" aria-hidden width={480} height={480} className="mx-auto size-28 mix-blend-multiply" />
                <p className="text-sm text-muted-foreground">還沒有座標，所以不會出現在地圖上。</p>
                <Button asChild variant="outline" size="sm">
                  <Link href={`${editHref}#latitude`}>補充位置</Link>
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      <RestaurantVisits
        visits={visits}
        workspaceId={workspaceId}
        restaurantId={r.id}
        restaurantName={r.name}
        currentUserId={ctx.userId}
        kind={r.kind}
      />
    </div>
  );
}
