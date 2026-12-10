"use client";

import { ImagePlus, Loader2, X } from "lucide-react";
import { useEffect, useEffectEvent, useRef, useState } from "react";

import { CoverImage } from "@/components/common/cover-image";
import { imageFilesFrom, PASTE_HINT_KEY, shouldHandlePaste } from "@/lib/images/clipboard";
import { ImageError } from "@/lib/images/compress";
import type { ImagePreset, StorageBucket } from "@/lib/images/constants";
import { uploadImage } from "@/lib/storage/upload";
import { cn } from "@/lib/utils";

type Item = { path: string; url: string | null };

/** 多張照片上傳：每張都會壓縮後上傳，表單只送出路徑（name 可重複） */
export function MultiImageUploadField({
  name,
  bucket,
  prefix,
  preset = "photo",
  initial = [],
  max,
  onBusyChange,
}: {
  name: string;
  bucket: StorageBucket;
  prefix: string;
  preset?: ImagePreset;
  initial?: Item[];
  max: number;
  /** 上傳中狀態改變時通知（表單可在上傳完成前停用送出） */
  onBusyChange?: (busy: boolean) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);
  const [items, setItems] = useState<Item[]>(initial);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    onBusyChange?.(uploading > 0);
  }, [uploading, onBusyChange]);

  async function onFiles(files: FileList | File[] | null) {
    if (!files?.length) return;
    setError(null);
    const room = max - items.length;
    const list = Array.from(files).slice(0, room);
    if (files.length > room) setError(`最多 ${max} 張，已略過多出的照片`);
    setUploading((n) => n + list.length);
    // 依序上傳，避免手機同時壓縮多張大圖造成卡頓
    for (const file of list) {
      try {
        const r = await uploadImage({ file, bucket, prefix, preset });
        setItems((cur) => [...cur, { path: r.path, url: r.previewUrl }]);
      } catch (e) {
        setError(e instanceof ImageError ? e.message : "有照片上傳失敗，請再試一次");
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  // 電腦版：Ctrl+V／⌘V 貼上、拖曳加入照片
  const onPaste = useEffectEvent((e: ClipboardEvent) => {
    if (!shouldHandlePaste(rootRef.current)) return;
    const files = imageFilesFrom(e.clipboardData);
    if (!files.length) return;
    e.preventDefault();
    void onFiles(files);
  });
  useEffect(() => {
    const handler = (e: ClipboardEvent) => onPaste(e);
    window.addEventListener("paste", handler);
    return () => window.removeEventListener("paste", handler);
  }, []);

  return (
    <div
      ref={rootRef}
      className={cn("space-y-2 rounded-xl transition-shadow", dragging && "ring-2 ring-primary ring-offset-4 ring-offset-card")}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        void onFiles(imageFilesFrom(e.dataTransfer));
      }}
    >
      {items.map((it) => (
        <input key={it.path} type="hidden" name={name} value={it.path} />
      ))}
      <input
        ref={inputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        className="sr-only"
        aria-label="選擇照片"
        onChange={(e) => onFiles(e.target.files)}
      />
      <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5">
        {items.map((it, i) => (
          <li key={it.path} className="relative aspect-square overflow-hidden rounded-lg border">
            <CoverImage src={it.url} alt={`照片 ${i + 1}`} className="size-full" iconClassName="size-4" />
            <button
              type="button"
              onClick={() => setItems((cur) => cur.filter((x) => x.path !== it.path))}
              aria-label={`移除照片 ${i + 1}`}
              className="absolute right-1 top-1 flex size-6 items-center justify-center rounded-full bg-black/55 text-white"
            >
              <X className="size-3.5" />
            </button>
          </li>
        ))}
        {Array.from({ length: uploading }).map((_, i) => (
          <li key={`u${i}`} className="flex aspect-square items-center justify-center rounded-lg border bg-muted">
            <Loader2 className="size-5 animate-spin text-muted-foreground" />
          </li>
        ))}
        {items.length + uploading < max ? (
          <li>
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="flex aspect-square w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed text-xs text-muted-foreground hover:bg-accent/50"
            >
              <ImagePlus className="size-5" />
              加照片
            </button>
          </li>
        ) : null}
      </ul>
      <p className="text-xs text-muted-foreground">
        {items.length} / {max} 張・上傳前會自動壓縮
        <span className="hidden md:inline">・可拖曳或按 {PASTE_HINT_KEY} 貼上</span>
      </p>
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  );
}
