"use client";

import { RotateCw, TriangleAlert } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <EmptyState
        icon={TriangleAlert}
        title="發生錯誤"
        description="可能是網路中斷或伺服器暫時無法回應，請稍後再試。"
        action={
          <Button onClick={reset} variant="outline">
            <RotateCw />
            重新載入
          </Button>
        }
        className="w-full max-w-md"
      />
    </div>
  );
}
