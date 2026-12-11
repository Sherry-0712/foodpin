"use client";

import { useMemo, useRef, useState, type ComponentProps } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

const MAX_CHIPS = 10;

/**
 * 文字欄位＋可直接點選的建議按鈕。
 * 取代 <datalist>：iOS Safari 等手機瀏覽器不會顯示 datalist 選單。
 * 輸入框維持非受控（表單的自動帶入會直接寫入 DOM 值），
 * 這裡只追蹤目前文字來篩選建議。
 */
export function SuggestionInput({
  suggestions,
  defaultValue,
  className,
  ...props
}: Omit<ComponentProps<typeof Input>, "list" | "defaultValue"> & {
  suggestions: readonly string[];
  defaultValue?: string;
}) {
  const [text, setText] = useState(defaultValue ?? "");
  const inputRef = useRef<HTMLInputElement>(null);

  const unique = useMemo(() => [...new Set(suggestions.filter(Boolean))], [suggestions]);
  const query = text.trim().toLowerCase();
  const visible = useMemo(() => {
    const matched = query ? unique.filter((s) => s.toLowerCase().includes(query)) : unique;
    return matched.slice(0, MAX_CHIPS);
  }, [unique, query]);

  function pick(value: string) {
    const el = inputRef.current;
    if (!el) return;
    el.value = value;
    setText(value);
  }

  return (
    <div className={cn("space-y-2", className)}>
      <Input
        {...props}
        ref={inputRef}
        defaultValue={defaultValue}
        autoComplete="off"
        onInput={(e) => {
          setText(e.currentTarget.value);
          props.onInput?.(e);
        }}
      />
      {visible.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="建議選項">
          {visible.map((s) => {
            const active = s.toLowerCase() === query;
            return (
              <button
                key={s}
                type="button"
                onClick={() => pick(s)}
                aria-pressed={active}
                className={cn(
                  "rounded-full border px-2.5 py-1 text-xs transition-colors",
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                {s}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
