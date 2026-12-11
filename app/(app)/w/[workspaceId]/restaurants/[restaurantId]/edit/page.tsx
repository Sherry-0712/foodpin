import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { PageHeader } from "@/components/common/page-header";
import { RestaurantForm } from "@/components/restaurants/restaurant-form";
import { getFilterOptions, getRestaurant, getWorkspaceTags } from "@/lib/data/restaurants";
import { STORAGE_BUCKETS } from "@/lib/images/constants";
import { signPath } from "@/lib/storage/server";
import { isValidWorkspaceId } from "@/lib/workspace/shell";
import { requireWorkspace } from "@/lib/workspace/page-context";

/** 表單會呼叫地址與捷運站查詢（外部免費服務可能較慢），放寬伺服器執行時間上限 */
export const maxDuration = 30;

export const metadata: Metadata = { title: "編輯餐廳" };

export default async function EditRestaurantPage({
  params,
}: PageProps<"/w/[workspaceId]/restaurants/[restaurantId]/edit">) {
  const { workspaceId, restaurantId } = await params;
  const ctx = await requireWorkspace(workspaceId);
  if (ctx.preview || !isValidWorkspaceId(restaurantId)) notFound();

  const [restaurant, tags, options] = await Promise.all([
    getRestaurant(workspaceId, restaurantId),
    getWorkspaceTags(workspaceId),
    getFilterOptions(workspaceId),
  ]);
  if (!restaurant) notFound();
  const coverUrl = await signPath(STORAGE_BUCKETS.media, restaurant.coverImagePath);

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="編輯餐廳" description={restaurant.name} />
      <RestaurantForm workspaceId={workspaceId} tags={tags} usedCuisines={options.cuisinesByKind} restaurant={restaurant} coverUrl={coverUrl} />
    </div>
  );
}
