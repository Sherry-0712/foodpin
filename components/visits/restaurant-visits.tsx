import { CalendarCheck } from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { Visit } from "@/lib/data/visits";
import { summarizeRatings } from "@/lib/visits/summary";

import { RatingStars } from "./rating-stars";
import { VisitCard } from "./visit-card";
import { VisitDialog } from "./visit-dialog";

/** 餐廳詳細頁：平均評分＋所有成員的用餐紀錄 */
export function RestaurantVisits({
  visits,
  workspaceId,
  restaurantId,
  restaurantName,
  currentUserId,
}: {
  visits: Visit[];
  workspaceId: string;
  restaurantId: string;
  restaurantName: string;
  currentUserId: string;
}) {
  const summary = summarizeRatings(visits);
  const members = new Set(visits.map((v) => v.userId)).size;
  const mine = visits.filter((v) => v.userId === currentUserId).length;

  return (
    <Card id="visits">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
        <CardTitle className="flex items-center gap-2">
          <CalendarCheck className="size-4" />
          成員用餐紀錄
        </CardTitle>
        <VisitDialog
          workspaceId={workspaceId}
          restaurantId={restaurantId}
          restaurantName={restaurantName}
          userId={currentUserId}
        />
      </CardHeader>
      <CardContent className="space-y-4">
        {visits.length ? (
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl bg-muted/50 px-4 py-3">
            <div className="flex items-center gap-3">
              <span className="text-3xl font-semibold tabular-nums">{summary.average?.toFixed(1) ?? "—"}</span>
              <div>
                <RatingStars value={summary.average} size="md" />
                <p className="text-xs text-muted-foreground">平均評分（{summary.ratedCount} 筆評分）</p>
              </div>
            </div>
            <p className="text-sm text-muted-foreground">
              {members} 位成員・共 {summary.visitCount} 次用餐
              {mine ? `・你吃過 ${mine} 次` : ""}
            </p>
          </div>
        ) : null}

        {visits.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            還沒有人留下紀錄。吃過之後，記下日期、評分和心得吧！
          </p>
        ) : (
          <ul className="space-y-3">
            {visits.map((v) => (
              <li key={v.id}>
                <VisitCard visit={v} workspaceId={workspaceId} currentUserId={currentUserId} restaurantName={restaurantName} />
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
