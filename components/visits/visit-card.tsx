import Link from "next/link";

import { UserAvatar } from "@/components/layout/user-avatar";
import { PLACE_KIND_META, type PlaceKind } from "@/lib/constants/restaurant";
import type { Visit } from "@/lib/data/visits";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";

import { DeleteVisitButton } from "./delete-visit-button";
import { PhotoGallery } from "./photo-gallery";
import { RatingStars } from "./rating-stars";
import { EditVisitButton } from "./visit-dialog";

/**
 * 一筆用餐紀錄。只有建立者看得到「編輯／刪除」；
 * 就算有人自行呼叫 API，資料庫 RLS 也只允許建立者修改。
 */
export function VisitCard({
  visit,
  workspaceId,
  currentUserId,
  restaurantName,
  restaurantHref,
  className,
  kind = "restaurant",
}: {
  visit: Visit;
  workspaceId: string;
  currentUserId: string;
  restaurantName: string;
  /** 在「吃過紀錄」頁顯示餐廳名稱與連結 */
  restaurantHref?: string;
  className?: string;
  kind?: PlaceKind;
}) {
  const isMine = visit.userId === currentUserId;
  return (
    <article className={cn("space-y-3 rounded-xl border bg-card p-4", isMine && "border-primary/25", className)}>
      <header className="flex items-start gap-3">
        <UserAvatar name={visit.userName} src={visit.userAvatarUrl} className="size-9" />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm">
            <span className="font-medium">{visit.userName}</span>
            {isMine ? <span className="ml-1 text-xs text-muted-foreground">（你）</span> : null}
            {restaurantHref ? (
              <>
                <span className="text-muted-foreground"> {PLACE_KIND_META[kind].visitVerb}了 </span>
                <Link href={restaurantHref} className="font-medium text-primary hover:underline">
                  {restaurantName}
                </Link>
              </>
            ) : null}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1">
            <RatingStars value={visit.rating} />
            {visit.rating !== null ? <span className="text-xs font-medium tabular-nums">{visit.rating.toFixed(1)}</span> : null}
            <span className="text-xs text-muted-foreground">{formatDate(`${visit.visitDate}T00:00:00+08:00`)}</span>
          </div>
        </div>
        {isMine ? (
          <div className="flex shrink-0">
            <EditVisitButton
              workspaceId={workspaceId}
              restaurantId={visit.restaurantId}
              restaurantName={restaurantName}
              userId={currentUserId}
              visit={visit}
              kind={kind}
            />
            <DeleteVisitButton workspaceId={workspaceId} restaurantId={visit.restaurantId} visitId={visit.id} />
          </div>
        ) : null}
      </header>
      {visit.review ? <p className="whitespace-pre-line text-sm leading-relaxed">{visit.review}</p> : null}
      <PhotoGallery photos={visit.photos} title={`${visit.userName} 的 ${restaurantName}`} />
    </article>
  );
}
