import Link from "next/link";
import { Clapperboard, Clock, Star, TrainFront, Wallet } from "lucide-react";

import { CoverImage } from "@/components/common/cover-image";
import type { RestaurantListItem } from "@/lib/data/restaurants";
import { formatCost, formatRegion } from "@/lib/format";
import { sourceLabel } from "@/lib/source-links";

import { PlaceKindIcon } from "./place-kind-icon";
import { StatusBadge } from "./status-badge";

export function RestaurantCard({
  restaurant: r,
  href,
  coverUrl,
}: {
  restaurant: RestaurantListItem;
  href: string;
  coverUrl?: string | null;
}) {
  const budget = formatCost(r.kind, r.budgetMin, r.budgetMax);
  const region = formatRegion(r.city, r.district);
  return (
    <article className="group relative overflow-hidden rounded-2xl border bg-card transition-shadow hover:shadow-md">
      <div className="relative aspect-[4/3] overflow-hidden">
        <CoverImage src={coverUrl} alt={r.name} kind={r.kind} className="size-full transition-transform duration-300 group-hover:scale-[1.02]" />
        <div className="absolute left-3 top-3 flex items-center gap-1.5">
          <span
            className="flex size-6 items-center justify-center rounded-full bg-card/90 text-foreground shadow-sm backdrop-blur"
            title={r.kind === "attraction" ? "景點" : "餐廳"}
          >
            <PlaceKindIcon kind={r.kind} className="size-3.5" />
            <span className="sr-only">{r.kind === "attraction" ? "景點" : "餐廳"}</span>
          </span>
          <StatusBadge status={r.status} kind={r.kind} className="bg-card/90 backdrop-blur" />
        </div>
      </div>
      <div className="space-y-2 p-4">
        <div className="flex items-start justify-between gap-2">
        <h3 className="line-clamp-1 font-semibold">
          <Link href={href} className="after:absolute after:inset-0 focus-visible:outline-none">
            {r.name}
          </Link>
        </h3>
          {r.averageRating !== null ? (
            <span className="inline-flex shrink-0 items-center gap-0.5 text-sm font-medium tabular-nums" aria-label={`平均 ${r.averageRating} 分`}>
              <Star className="size-4 text-status-want" fill="currentColor" strokeWidth={0} />
              {r.averageRating.toFixed(1)}
            </span>
          ) : null}
        </div>
        <p className="line-clamp-1 text-sm text-muted-foreground">
          {[region, r.cuisineType].filter(Boolean).join("・") || "尚未填寫地區"}
        </p>
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          {budget ? (
            <span className="inline-flex items-center gap-1"><Wallet className="size-3.5" />{budget}</span>
          ) : null}
          {r.kind === "attraction" && r.visitDuration ? (
            <span className="inline-flex items-center gap-1"><Clock className="size-3.5" />{r.visitDuration}</span>
          ) : null}
          {r.nearestMrtStation ? (
            <span className="inline-flex items-center gap-1">
              <TrainFront className="size-3.5" />
              {r.nearestMrtStation}
              {r.walkingMinutes !== null ? ` ${r.walkingMinutes} 分` : ""}
            </span>
          ) : null}
        </div>
        {r.tags.length ? (
          <div className="flex flex-wrap gap-1">
            {r.tags.slice(0, 3).map((t) => (
              <span key={t.id} className="rounded-full px-2 py-0.5 text-[11px] text-white" style={{ backgroundColor: t.color }}>
                {t.name}
              </span>
            ))}
          </div>
        ) : null}
        <div className="flex items-center justify-between pt-1 text-xs text-muted-foreground">
          <span className="truncate">{r.creatorName ? `${r.creatorName} 收藏` : ""}</span>
          {r.sourceUrl ? (
            <a
              href={r.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="relative z-10 inline-flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-accent hover:text-accent-foreground"
            >
              <Clapperboard className="size-3.5" />
              {sourceLabel(r.sourceUrl)}
            </a>
          ) : null}
        </div>
      </div>
    </article>
  );
}
