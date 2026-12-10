"use client";

import { ImagePlus, Loader2, RefreshCw, Trash2 } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { CoverImage } from "@/components/common/cover-image";
import { Button } from "@/components/ui/button";
import { imageFilesFrom, PASTE_HINT_KEY, shouldHandlePaste } from "@/lib/images/clipboard";
import { ImageError } from "@/lib/images/compress";
import type { ImagePreset, StorageBucket } from "@/lib/images/constants";
import { uploadImage } from "@/lib/storage/upload";
import { cn } from "@/lib/utils";

/**
 * 圖片上傳欄位：選擇 → 瀏覽器壓縮 → 上傳到私有 Storage → 把路徑放進隱藏欄位。
 * 表單送出時只送路徑，不送檔案。
 */
export function ImageUploadField({
  name,
  bucket,
  prefix,
  preset = "cover",
  initialPath,
  initialUrl,
  label = "照片",
  aspectClassName = "aspect-[4/3]",
  disabled,
  compact = false,
  onChange,
}: {
  name: string;
  bucket: StorageBucket;
  prefix: string;
  preset?: ImagePreset;
  initialPath?: string | null;
  initialUrl?: string | null;
  label?: string;
  aspectClassName?: string;
  disabled?: boolean;
  /** 小尺寸（例如頭像）：只顯示圖示 */
  compact?: boolean;
  onChange?: (path: string | null) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [path, setPath] = useState<string | null>(initialPath ?? null);
  const [preview, setPreview] = useState<string | null>(initialUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // 釋放本機預覽用的 object URL
  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const result = await uploadImage({ file, bucket, prefix, preset });
      setPath(result.path);
      setPreview(result.previewUrl);
      onChange?.(result.path);
    } catch (e) {
      setError(e instanceof ImageError ? e.message : "圖片上傳失敗，請再試一次");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  // 電腦版：Ctrl+V／⌘V 直接貼上剛截的圖或複製的圖片
  const onPaste = useEffectEvent((e: ClipboardEvent) => {
    if (disabled || uploading || !shouldHandlePaste(rootRef.current)) return;
    const [file] = imageFilesFrom(e.clipboardData);
    if (!file) return; // 剪貼簿是文字時不攔截，照常貼到輸入框
    e.preventDefault();
    void onFile(file);
  });
  useEffect(() => {
    const handler = (e: ClipboardEvent) => onPaste(e);
    window.addEventListener("paste", handler);
    return () => window.removeEventListener("paste", handler);
  }, []);

  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (disabled || uploading) return;
    const [file] = imageFilesFrom(e.dataTransfer);
    if (file) void onFile(file);
  }

  function clear() {
    setPath(null);
    setPreview(null);
    setError(null);
    onChange?.(null);
  }

  return (
    <div ref={rootRef} className="space-y-2">
      <input type="hidden" name={name} value={path ?? ""} />
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="sr-only"
        aria-label={`選擇${label}`}
        onChange={(e) => onFile(e.target.files?.[0])}
        disabled={disabled || uploading}
      />
      <div
        className={cn(
          "relative overflow-hidden rounded-xl border bg-muted transition-shadow",
          dragging && "ring-2 ring-primary ring-offset-2 ring-offset-background",
          aspectClassName,
        )}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled && !uploading) setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
      >
        {preview ? (
          <CoverImage src={preview} alt={label} className="size-full" />
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={disabled || uploading}
            className="flex size-full flex-col items-center justify-center gap-2 text-sm text-muted-foreground transition-colors hover:bg-accent/50 disabled:cursor-not-allowed"
          >
            <ImagePlus className="size-7" strokeWidth={1.5} />
            {compact ? (
              <span className="sr-only">新增{label}</span>
            ) : (
              <>
                新增{label}
                <span className="text-xs">JPG、PNG、WebP，會自動壓縮</span>
                <span className="hidden text-xs md:inline">也可以直接拖曳，或按 {PASTE_HINT_KEY} 貼上截圖</span>
              </>
            )}
          </button>
        )}
        {uploading ? (
          <div className="absolute inset-0 flex items-center justify-center gap-2 bg-card/70 text-sm">
            <Loader2 className="size-4 animate-spin" />
            上傳中…
          </div>
        ) : null}
      </div>
      {preview && !uploading ? (
        <div className={cn("flex gap-2", compact && "flex-col gap-1")}>
          <Button type="button" variant="outline" size="sm" onClick={() => inputRef.current?.click()} disabled={disabled}>
            <RefreshCw />
            更換
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={clear} disabled={disabled}>
            <Trash2 />
            移除
          </Button>
        </div>
      ) : null}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
