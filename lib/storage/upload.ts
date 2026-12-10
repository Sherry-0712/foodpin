"use client";

import { compressImage, extensionFor, ImageError } from "@/lib/images/compress";
import { MAX_UPLOAD_BYTES, type ImagePreset, type StorageBucket } from "@/lib/images/constants";
import { createClient } from "@/lib/supabase/client";

/**
 * 壓縮後上傳到私有 bucket，回傳 Storage 路徑。
 * 是否允許上傳由 Storage RLS 判斷（路徑第一層必須是使用者所屬的空間）。
 */
export async function uploadImage(options: {
  file: File;
  bucket: StorageBucket;
  prefix: string;
  preset: ImagePreset;
}): Promise<{ path: string; previewUrl: string }> {
  const blob = await compressImage(options.file, options.preset);
  if (blob.size > MAX_UPLOAD_BYTES[options.bucket]) {
    throw new ImageError("壓縮後仍超過大小上限，請換一張圖片");
  }

  const path = `${options.prefix}${crypto.randomUUID()}.${extensionFor(blob.type)}`;
  const supabase = createClient();
  const { error } = await supabase.storage.from(options.bucket).upload(path, blob, {
    contentType: blob.type,
    cacheControl: "31536000",
    upsert: false,
  });
  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes("row-level security") || msg.includes("unauthorized") || msg.includes("403")) {
      throw new ImageError("你沒有權限上傳到這裡");
    }
    if (msg.includes("fetch") || msg.includes("network")) throw new ImageError("網路中斷，圖片上傳失敗，請再試一次");
    throw new ImageError("圖片上傳失敗，請再試一次");
  }
  return { path, previewUrl: URL.createObjectURL(blob) };
}
