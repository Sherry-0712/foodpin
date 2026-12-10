"use client";

import Link from "next/link";
import { CircleAlert, CircleCheck, Copy, Loader2, Redo2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { copyRestaurants, type CopyResultItem } from "@/lib/actions/copy-restaurants";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

export type CopyTarget = { id: string; name: string };

/** 把一間或多間餐廳複製到其他空間 */
export function CopyDialog({
  open,
  onOpenChange,
  sourceWorkspaceId,
  restaurantIds,
  title,
  targets,
  onDone,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sourceWorkspaceId: string;
  restaurantIds: string[];
  /** 例如「巷口牛肉麵」或「3 間餐廳」 */
  title: string;
  targets: CopyTarget[];
  onDone?: () => void;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [results, setResults] = useState<CopyResultItem[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function reset(next: boolean) {
    if (!next) {
      if (results) onDone?.();
      setSelected([]);
      setResults(null);
      setError(null);
    }
    onOpenChange(next);
  }

  function submit() {
    setError(null);
    startTransition(async () => {
      const r = await copyRestaurants({ sourceWorkspaceId, restaurantIds, targetWorkspaceIds: selected }).catch(() => ({
        ok: false as const,
        message: "網路中斷或伺服器忙碌，請再試一次",
      }));
      if (!r.ok) {
        setError(r.message);
        return;
      }
      setResults(r.items);
      const copied = r.items.filter((i) => i.status === "copied").length;
      const skipped = r.items.filter((i) => i.status === "skipped").length;
      if (copied) toast.success(`已複製 ${copied} 間${skipped ? `，略過 ${skipped} 間重複的` : ""}`);
      else toast.message("沒有複製任何餐廳（都已經存在）");
    });
  }

  const grouped = results
    ? targets
        .map((t) => ({ target: t, items: results.filter((r) => r.targetWorkspaceId === t.id) }))
        .filter((g) => g.items.length)
    : [];

  return (
    <Dialog open={open} onOpenChange={reset}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>複製到其他空間</DialogTitle>
          <DialogDescription>
            {results
              ? "複製完成"
              : `把${restaurantIds.length > 1 ? ` ${title} ` : `「${title}」`}複製到你加入的其他空間。照片、共同備註、收藏狀態與同名標籤會一起帶過去；個人用餐紀錄不會複製。`}
          </DialogDescription>
        </DialogHeader>

        {results ? (
          <div className="max-h-[55dvh] space-y-4 overflow-y-auto">
            {grouped.map(({ target, items }) => (
              <section key={target.id} className="space-y-2">
                <h3 className="text-sm font-semibold">{target.name}</h3>
                <ul className="space-y-1.5 text-sm">
                  {items.map((it, i) => {
                    const Icon = it.status === "copied" ? CircleCheck : it.status === "skipped" ? Redo2 : CircleAlert;
                    const href = it.restaurantId ? `${routes.restaurants(it.targetWorkspaceId)}/${it.restaurantId}` : null;
                    return (
                      <li key={`${it.name}-${i}`} className="flex items-start gap-2">
                        <Icon
                          className={cn(
                            "mt-0.5 size-4 shrink-0",
                            it.status === "copied" && "text-[#3f6b5f]",
                            it.status === "skipped" && "text-[#8a6326]",
                            it.status === "failed" && "text-destructive",
                          )}
                        />
                        <span className="min-w-0 flex-1">
                          {href ? (
                            <Link href={href} className="font-medium hover:underline" onClick={() => reset(false)}>
                              {it.name}
                            </Link>
                          ) : (
                            <span className="font-medium">{it.name}</span>
                          )}
                          <span className="text-muted-foreground">
                            {it.status === "copied"
                              ? it.photoCopied === false
                                ? "・已複製（照片沒有複製成功）"
                                : "・已複製"
                              : `・略過：${it.reason ?? "未知原因"}`}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
        ) : targets.length === 0 ? (
          <p className="rounded-lg bg-muted px-4 py-6 text-center text-sm text-muted-foreground">
            你目前只加入這一個空間。
            <Link href={`${routes.workspaces}?create=1`} className="ml-1 text-primary hover:underline">
              建立新空間
            </Link>
          </p>
        ) : (
          <fieldset className="space-y-2">
            <legend className="mb-2 text-sm font-medium">選擇目標空間</legend>
            {targets.map((t) => {
              const checked = selected.includes(t.id);
              return (
                <label
                  key={t.id}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring",
                    checked ? "border-primary/50 bg-sidebar-active" : "hover:bg-accent/40",
                  )}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(e) =>
                      setSelected((cur) => (e.target.checked ? [...cur, t.id] : cur.filter((x) => x !== t.id)))
                    }
                    className="size-4 accent-[var(--primary)]"
                  />
                  <span className="flex size-8 items-center justify-center rounded-md bg-accent text-sm font-semibold text-accent-foreground">
                    {t.name.charAt(0)}
                  </span>
                  <span className="flex-1 truncate font-medium">{t.name}</span>
                </label>
              );
            })}
          </fieldset>
        )}

        {error ? <p className="text-sm text-destructive">{error}</p> : null}

        <DialogFooter>
          {results ? (
            <Button onClick={() => reset(false)}>完成</Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => reset(false)}>
                取消
              </Button>
              {targets.length ? (
                <Button onClick={submit} disabled={!selected.length || pending}>
                  {pending ? <Loader2 className="animate-spin" /> : <Copy />}
                  {pending ? "複製中…" : selected.length > 1 ? `複製到 ${selected.length} 個空間` : "複製"}
                </Button>
              ) : null}
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** 詳細頁用：按鈕＋對話框 */
export function CopyRestaurantButton({
  sourceWorkspaceId,
  restaurantId,
  name,
  targets,
}: {
  sourceWorkspaceId: string;
  restaurantId: string;
  name: string;
  targets: CopyTarget[];
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" onClick={() => setOpen(true)}>
        <Copy />
        <span className="hidden sm:inline">複製到其他空間</span>
        <span className="sm:hidden">複製</span>
      </Button>
      <CopyDialog
        open={open}
        onOpenChange={setOpen}
        sourceWorkspaceId={sourceWorkspaceId}
        restaurantIds={[restaurantId]}
        title={name}
        targets={targets}
      />
    </>
  );
}
