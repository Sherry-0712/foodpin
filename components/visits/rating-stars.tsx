import { Star, StarHalf } from "lucide-react";

import { cn } from "@/lib/utils";

/** 顯示評分（支援半星） */
export function RatingStars({
  value,
  size = "sm",
  className,
}: {
  value: number | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const px = size === "lg" ? "size-6" : size === "md" ? "size-5" : "size-4";
  if (value === null) return <span className={cn("text-xs text-muted-foreground", className)}>未評分</span>;
  return (
    <span className={cn("inline-flex items-center", className)} role="img" aria-label={`${value} 分（滿分 5 分）`}>
      {[1, 2, 3, 4, 5].map((i) => {
        const full = value >= i;
        const half = !full && value >= i - 0.5;
        return (
          <span key={i} className={cn("relative inline-block", px)}>
            <Star className={cn("absolute inset-0 text-[#e5ddd0]", px)} fill="currentColor" strokeWidth={0} />
            {full ? (
              <Star className={cn("absolute inset-0 text-status-want", px)} fill="currentColor" strokeWidth={0} />
            ) : half ? (
              <StarHalf className={cn("absolute inset-0 text-status-want", px)} fill="currentColor" strokeWidth={0} />
            ) : null}
          </span>
        );
      })}
    </span>
  );
}
