"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { toast } from "sonner";

const NOTICES: Record<string, { type: "success" | "error"; message: string }> = {
  created: { type: "success", message: "已新增收藏，所有成員都看得到了" },
  updated: { type: "success", message: "已儲存變更" },
  deleted: { type: "success", message: "已刪除餐廳" },
  tags_failed: { type: "error", message: "餐廳已儲存，但標籤更新失敗，請再試一次" },
};

/** 讀取網址上的 ?notice=xxx 顯示提示，接著把參數移除（重新整理不會再出現） */
export function NoticeToast() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const notice = params.get("notice");

  useEffect(() => {
    if (!notice) return;
    const n = NOTICES[notice];
    if (n) toast[n.type](n.message);
    const next = new URLSearchParams(params.toString());
    next.delete("notice");
    const qs = next.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }, [notice, params, pathname, router]);

  return null;
}
