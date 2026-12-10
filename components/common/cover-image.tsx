import { UtensilsCrossed } from "lucide-react";

import { cn } from "@/lib/utils";

/**
 * 顯示私有 Storage 圖片（signed URL）。
 * 使用原生 <img>：signed URL 每次不同，且圖片已在上傳前壓縮，不需要 Next.js 圖片最佳化。
 */
export function CoverImage({
  src,
  alt,
  className,
  iconClassName,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  iconClassName?: string;
}) {
  if (!src) {
    return (
      <div
        className={cn(
          "flex items-center justify-center bg-gradient-to-br from-[#efe9df] to-[#e5ddd0] text-[#b5a991]",
          className,
        )}
        role="img"
        aria-label={`${alt}（沒有照片）`}
      >
        <UtensilsCrossed className={cn("size-8", iconClassName)} strokeWidth={1.5} />
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={alt} loading="lazy" decoding="async" className={cn("object-cover", className)} />
  );
}
