import Link from "next/link";
import { Clapperboard, MapPinOff } from "lucide-react";

import { CoverImage } from "@/components/common/cover-image";
import type { RestaurantListItem } from "@/lib/data/restaurants";
import { formatCost, formatRegion } from "@/lib/format";
import { sourceLabel } from "@/lib/source-links";

import { PlaceKindIcon } from "./place-kind-icon";
import { StatusBadge } from "./status-badge";

/** 列表檢視的一列 */
export function RestaurantRow({
  restaurant: r,
  href,
  coverUrl,
  as: Tag = "li",
}: {
  restaurant: RestaurantListItem;
  href: string;
  coverUrl?: string | null;
  as?: "li" | "div";
}) {
  const details = [
    formatRegion(r.city, r.district),
    r.cuisineType,
    formatCost(r.kind, r.budgetMin, r.budgetMax),
    r.kind === "attraction" ? r.visitDuration : null,
    r.averageRating !== null ? `★ ${r.averageRating.toFixed(1)}` : null,
    r.nearestMrtStation ? `捷運${r.nearestMrtStation}` : null,
  ].filter(Boolean);
  return (
    <Tag className="relative flex items-center gap-3 px-3 py-3 transition-colors hover:bg-accent/40 sm:px-4">
      <CoverImage src={coverUrl} alt={r.name} kind={r.kind} className="size-14 shrink-0 rounded-lg sm:size-16" iconClassName="size-5" />
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <PlaceKindIcon kind={r.kind} className="size-3.5 shrink-0 text-muted-foreground" />
          <span className="sr-only">{r.kind === "attraction" ? "景點" : "餐廳"}</span>
          <Link href={href} className="truncate font-medium after:absolute after:inset-0 focus-visible:outline-none">
            {r.name}
          </Link>
          <StatusBadge status={r.status} kind={r.kind} className="shrink-0" />
        </div>
        <p className="truncate text-sm text-muted-foreground">{details.join("・") || "尚未填寫資訊"}</p>
        <p className="truncate text-xs text-muted-foreground">
          {r.creatorName ? `${r.creatorName} 收藏` : ""}
          {r.latitude === null ? (
            <span className="ml-2 inline-flex items-center gap-0.5 text-[#8a6326]">
              <MapPinOff className="size-3" />
              未設定位置
            </span>
          ) : null}
        </p>
      </div>
      {r.sourceUrl ? (
        <a
          href={r.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`${r.name} 的 ${sourceLabel(r.sourceUrl)}`}
          className="relative z-10 rounded-md p-2 text-muted-foreground hover:bg-accent hover:text-accent-foreground"
        >
          <Clapperboard className="size-4" />
        </a>
      ) : null}
    </Tag>
  );
}
