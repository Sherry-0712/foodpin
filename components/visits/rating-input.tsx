"use client";

import { Star, StarHalf } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/utils";

const VALUES = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5];

/**
 * 半星評分輸入：每顆星的左半邊是 x.5、右半邊是 x.0。
 * 鍵盤可用左右方向鍵調整，Delete 清除。
 */
export function RatingInput({
  name,
  defaultValue,
}: {
  name: string;
  defaultValue?: number | null;
}) {
  const [value, setValue] = useState<number | null>(defaultValue ?? null);
  const [hover, setHover] = useState<number | null>(null);
  const shown = hover ?? value ?? 0;

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "ArrowRight" || e.key === "ArrowUp") {
      e.preventDefault();
      setValue((v) => Math.min(5, (v ?? 0) + 0.5));
    } else if (e.key === "ArrowLeft" || e.key === "ArrowDown") {
      e.preventDefault();
      setValue((v) => (v === null || v <= 0.5 ? null : v - 0.5));
    } else if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      setValue(null);
    }
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <input type="hidden" name={name} value={value ?? ""} />
      <div
        role="slider"
        tabIndex={0}
        aria-label="評分"
        aria-valuemin={0}
        aria-valuemax={5}
        aria-valuenow={value ?? 0}
        aria-valuetext={value === null ? "未評分" : `${value} 分`}
        onKeyDown={onKeyDown}
        onMouseLeave={() => setHover(null)}
        className="flex rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {[1, 2, 3, 4, 5].map((i) => {
          const full = shown >= i;
          const half = !full && shown >= i - 0.5;
          return (
            <span key={i} className="relative size-9">
              <Star className="absolute inset-0 size-9 text-[#e5ddd0]" fill="currentColor" strokeWidth={0} />
              {full ? (
                <Star className="absolute inset-0 size-9 text-status-want" fill="currentColor" strokeWidth={0} />
              ) : half ? (
                <StarHalf className="absolute inset-0 size-9 text-status-want" fill="currentColor" strokeWidth={0} />
              ) : null}
              {[i - 0.5, i].map((v, idx) => (
                <button
                  key={v}
                  type="button"
                  tabIndex={-1}
                  aria-label={`${v} 分`}
                  onMouseEnter={() => setHover(v)}
                  onClick={() => {
                    setHover(null);
                    setValue(value === v ? null : v);
                  }}
                  className={cn("absolute inset-y-0 w-1/2", idx === 0 ? "left-0" : "right-0")}
                />
              ))}
            </span>
          );
        })}
      </div>
      <span className="min-w-14 text-sm font-medium tabular-nums">{value === null ? "未評分" : `${value.toFixed(1)} 分`}</span>
      {value !== null ? (
        <button type="button" onClick={() => setValue(null)} className="text-xs text-muted-foreground hover:text-foreground">
          清除
        </button>
      ) : null}
      <p className="sr-only">可選擇 {VALUES.join("、")} 分</p>
    </div>
  );
}
