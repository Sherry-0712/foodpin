"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { CoverImage } from "@/components/common/cover-image";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import type { VisitPhoto } from "@/lib/data/visits";

/** 照片縮圖＋點擊放大（左右切換） */
export function PhotoGallery({ photos, title }: { photos: VisitPhoto[]; title: string }) {
  const [index, setIndex] = useState<number | null>(null);
  const visible = photos.filter((p) => p.url);
  if (!visible.length) return null;
  const current = index !== null ? visible[index] : null;

  return (
    <>
      <ul className="flex gap-2 overflow-x-auto pb-1">
        {visible.map((p, i) => (
          <li key={p.path} className="shrink-0">
            <button
              type="button"
              onClick={() => setIndex(i)}
              className="block size-20 overflow-hidden rounded-lg border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring sm:size-24"
              aria-label={`放大照片 ${i + 1}`}
            >
              <CoverImage src={p.url} alt={`${title} 照片 ${i + 1}`} className="size-full" />
            </button>
          </li>
        ))}
      </ul>
      <Dialog open={index !== null} onOpenChange={(o) => !o && setIndex(null)}>
        <DialogContent
          className="max-w-3xl border-0 bg-black/95 p-2 text-white sm:p-3"
          onKeyDown={(e) => {
            if (index === null) return;
            if (e.key === "ArrowRight") setIndex((index + 1) % visible.length);
            if (e.key === "ArrowLeft") setIndex((index - 1 + visible.length) % visible.length);
          }}
        >
          <DialogTitle className="sr-only">{title}</DialogTitle>
          <DialogDescription className="sr-only">
            第 {(index ?? 0) + 1} 張，共 {visible.length} 張
          </DialogDescription>
          {current ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={current.url ?? ""} alt={`${title} 照片`} className="max-h-[80dvh] w-full rounded-lg object-contain" />
          ) : null}
          {visible.length > 1 && index !== null ? (
            <div className="flex items-center justify-between px-1 text-sm">
              <button type="button" onClick={() => setIndex((index - 1 + visible.length) % visible.length)} className="flex items-center gap-1 rounded-md p-2 hover:bg-white/10" aria-label="上一張">
                <ChevronLeft className="size-5" />
              </button>
              <span className="tabular-nums text-white/70">
                {index + 1} / {visible.length}
              </span>
              <button type="button" onClick={() => setIndex((index + 1) % visible.length)} className="flex items-center gap-1 rounded-md p-2 hover:bg-white/10" aria-label="下一張">
                <ChevronRight className="size-5" />
              </button>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </>
  );
}
