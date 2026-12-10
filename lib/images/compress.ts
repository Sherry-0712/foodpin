"use client";

import { ACCEPTED_IMAGE_TYPES, IMAGE_PRESETS, MAX_INPUT_BYTES, type ImagePreset } from "./constants";

export class ImageError extends Error {}

/**
 * 在瀏覽器壓縮圖片：依 EXIF 轉正、縮到最長邊上限、轉為 WebP（不支援時用 JPEG）。
 * 壓縮同時會去除照片中的 EXIF（含 GPS 位置）資訊。
 */
export async function compressImage(file: File, preset: ImagePreset): Promise<Blob> {
  if (file.size > MAX_INPUT_BYTES) throw new ImageError("圖片太大了（上限 20 MB）");
  const isHeic = /hei[cf]/i.test(file.type) || /\.hei[cf]$/i.test(file.name);
  if (!isHeic && !file.type.startsWith("image/")) throw new ImageError("請選擇圖片檔");

  const { maxSize, quality } = IMAGE_PRESETS[preset];

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    throw new ImageError(
      isHeic ? "這個瀏覽器無法讀取 HEIC 照片，請改用 JPG 或 PNG" : "無法讀取這張圖片，請改用 JPG、PNG 或 WebP",
    );
  }

  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new ImageError("無法處理圖片");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  const toBlob = (type: string) =>
    new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));

  let blob = await toBlob("image/webp");
  // 部分舊版 Safari 不支援輸出 WebP，會改回 PNG；此時改用 JPEG
  if (!blob || blob.type !== "image/webp") blob = await toBlob("image/jpeg");
  if (!blob || !(ACCEPTED_IMAGE_TYPES as readonly string[]).includes(blob.type)) {
    throw new ImageError("無法壓縮圖片");
  }
  return blob;
}

export function extensionFor(type: string): string {
  return type === "image/webp" ? "webp" : type === "image/png" ? "png" : "jpg";
}
