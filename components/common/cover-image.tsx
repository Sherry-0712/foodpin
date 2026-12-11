import type { PlaceKind } from "@/lib/constants/restaurant";
import { cn } from "@/lib/utils";

/** 沒有照片時使用的預設插圖 */
export const DEFAULT_COVERS: Record<PlaceKind, string> = {
  restaurant: "/images/cover-restaurant.webp",
  attraction: "/images/cover-attraction.webp",
};

/**
 * 顯示私有 Storage 圖片（signed URL）。
 * 使用原生 <img>：signed URL 每次不同，且圖片已在上傳前壓縮，不需要 Next.js 圖片最佳化。
 * 沒有照片時依種類顯示預設插圖（餐廳＝拉麵、景點＝山間步道）。
 */
export function CoverImage({
  src,
  alt,
  className,
  kind = "restaurant",
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  kind?: PlaceKind;
  /** 舊參數，保留相容；預設插圖不需要 */
  iconClassName?: string;
}) {
  const isFallback = !src;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src || DEFAULT_COVERS[kind]}
      alt={isFallback ? `${alt}（沒有照片，顯示預設插圖）` : alt}
      loading="lazy"
      decoding="async"
      className={cn("object-cover", isFallback && "opacity-90 saturate-[.85]", className)}
    />
  );
}
