import Link from "next/link";
import { SearchX } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh items-center justify-center px-4">
      <EmptyState
        icon={SearchX}
        title="找不到這個頁面"
        description="頁面不存在，或你沒有權限查看這個收藏空間。"
        action={
          <Button asChild variant="outline">
            <Link href="/workspaces">回到我的收藏空間</Link>
          </Button>
        }
        className="w-full max-w-md"
      />
    </div>
  );
}
