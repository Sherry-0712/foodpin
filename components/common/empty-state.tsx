import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** 空白狀態插圖（public/images/empty-*.webp） */
export const EMPTY_ILLUSTRATIONS = {
  /** 女孩抱著空白筆記本：還沒有收藏 */
  collection: "/images/empty-collection.webp",
  /** 拿放大鏡疑惑：搜尋沒有結果 */
  search: "/images/empty-search.webp",
  /** 攤開地圖找不到方向：沒有位置、找不到頁面 */
  location: "/images/empty-location.webp",
  /** 拿著相簿眨眼：還沒有紀錄 */
  visits: "/images/empty-visits.webp",
} as const;
export type EmptyIllustration = keyof typeof EMPTY_ILLUSTRATIONS;

export function EmptyState({
  icon: Icon,
  illustration,
  title,
  description,
  action,
  note,
  className,
}: {
  icon?: LucideIcon;
  /** 有插圖時取代圖示 */
  illustration?: EmptyIllustration;
  title: string;
  description?: string;
  action?: React.ReactNode;
  /** 開發階段提示，例如「Phase 4 實作」 */
  note?: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-2xl border border-dashed bg-card/60 px-6 py-14 text-center",
        illustration && "py-10",
        className,
      )}
    >
      {illustration ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={EMPTY_ILLUSTRATIONS[illustration]}
          alt=""
          aria-hidden
          width={480}
          height={480}
          className="mb-3 size-36 mix-blend-multiply sm:size-44"
        />
      ) : Icon ? (
        <div className="mb-4 flex size-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
          <Icon className="size-6" />
        </div>
      ) : null}
      <h2 className="text-base font-semibold">{title}</h2>
      {description ? (
        <p className="mt-1.5 max-w-sm text-sm text-muted-foreground">{description}</p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
      {note ? (
        <p className="mt-6 rounded-full bg-muted px-3 py-1 text-xs text-muted-foreground">
          {note}
        </p>
      ) : null}
    </div>
  );
}
