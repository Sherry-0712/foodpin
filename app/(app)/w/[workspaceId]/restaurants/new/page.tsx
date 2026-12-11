import type { Metadata } from "next";
import { Link2 } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { RestaurantForm } from "@/components/restaurants/restaurant-form";
import { isPlaceKind } from "@/lib/constants/restaurant";
import { getFilterOptions, getWorkspaceTags } from "@/lib/data/restaurants";
import { requireWorkspace } from "@/lib/workspace/page-context";

/** 表單會呼叫地址與捷運站查詢（外部免費服務可能較慢），放寬伺服器執行時間上限 */
export const maxDuration = 30;

export const metadata: Metadata = { title: "新增收藏" };

export default async function NewRestaurantPage({ params, searchParams }: PageProps<"/w/[workspaceId]/restaurants/new">) {
  const { workspaceId } = await params;
  const { kind } = await searchParams;
  const ctx = await requireWorkspace(workspaceId);

  if (ctx.preview) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <PageHeader title="新增收藏" />
        <EmptyState icon={Link2} title="預覽模式" description="設定 Supabase 後即可新增收藏。" />
      </div>
    );
  }

  const [tags, options] = await Promise.all([getWorkspaceTags(workspaceId), getFilterOptions(workspaceId)]);
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="新增收藏" description={`收藏到「${ctx.workspace.name}」，所有成員都會看到`} />
      <RestaurantForm workspaceId={workspaceId} tags={tags} usedCuisines={options.cuisinesByKind} initialKind={isPlaceKind(kind) ? kind : "restaurant"} />
    </div>
  );
}
