"use client";

import { Check } from "lucide-react";

import { cn } from "@/lib/utils";

export type PresetOption = { id: string; label: string; src: string };

/**
 * 預設圖片選擇格（頭像或封面）。
 * shape="circle"：圓形頭像；shape="wide"：16:9 封面。
 */
export function PresetGrid({
  options,
  value,
  onChange,
  shape,
  disabled,
  label,
}: {
  options: readonly PresetOption[];
  value: string | null;
  onChange: (id: string) => void;
  shape: "circle" | "wide";
  disabled?: boolean;
  label: string;
}) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn("grid gap-2.5", shape === "circle" ? "grid-cols-3 sm:grid-cols-5" : "grid-cols-2 sm:grid-cols-3")}
    >
      {options.map((o) => {
        const on = o.id === value;
        return (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={o.label}
            title={o.label}
            disabled={disabled}
            onClick={() => onChange(o.id)}
            className={cn(
              "group relative transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:opacity-60",
              shape === "circle" ? "aspect-square rounded-full" : "aspect-video rounded-xl",
              on ? "ring-[3px] ring-primary ring-offset-2 ring-offset-background" : "hover:scale-[1.03]",
            )}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={o.src} alt="" loading="lazy" className={cn("size-full object-cover", shape === "circle" ? "rounded-full" : "rounded-xl")} />
            {on ? (
              <span className="absolute right-0.5 top-0.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
                <Check className="size-3.5" strokeWidth={3} />
              </span>
            ) : null}
            {shape === "wide" ? (
              <span className="absolute inset-x-0 bottom-0 rounded-b-xl bg-gradient-to-t from-black/55 to-transparent px-2 pb-1 pt-4 text-left text-xs font-medium text-white">
                {o.label}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}
