import type { Metadata } from "next";
import { ImageIcon, Settings } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { DeleteWorkspaceButton, LeaveWorkspaceButton } from "@/components/settings/danger-zone";
import { InstantImageField } from "@/components/forms/instant-image-field";
import { CoverPresetPicker } from "@/components/presets/cover-preset-picker";
import { TagManager } from "@/components/settings/tag-manager";
import { WorkspaceInfoForm } from "@/components/settings/workspace-info-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { RoleBadge } from "@/components/workspace/role-badge";
import { setWorkspaceCover } from "@/lib/actions/images";
import { getWorkspaceTags } from "@/lib/data/restaurants";
import { resolveCoverSrc } from "@/lib/constants/presets";
import { formatDate } from "@/lib/format";
import { STORAGE_BUCKETS, storagePaths } from "@/lib/images/constants";
import { signPath } from "@/lib/storage/server";
import { requireWorkspace } from "@/lib/workspace/page-context";

export const metadata: Metadata = { title: "設定" };

export default async function SettingsPage({ params }: PageProps<"/w/[workspaceId]/settings">) {
  const { workspaceId } = await params;
  const ctx = await requireWorkspace(workspaceId);

  if (ctx.preview) {
    return (
      <div className="space-y-5">
        <PageHeader title="空間設定" description="名稱、封面、離開或刪除這個空間" />
        <EmptyState icon={Settings} title="預覽模式" />
      </div>
    );
  }

  const isOwner = ctx.role === "owner";
  const canManageTags = isOwner || ctx.role === "admin";
  const [tags, coverUrl] = await Promise.all([
    getWorkspaceTags(workspaceId),
    signPath(STORAGE_BUCKETS.media, ctx.workspace.coverImagePath),
  ]);
  const displayCover = resolveCoverSrc(coverUrl, ctx.workspace.coverPreset, workspaceId);
  const coverKey = `${ctx.workspace.coverImagePath ?? ""}|${ctx.workspace.coverPreset ?? ""}`;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader title="空間設定" description={`建立於 ${formatDate(ctx.workspace.createdAt)}`} actions={<RoleBadge role={ctx.role} />} />

      <Card>
        <CardHeader>
          <CardTitle>基本資料</CardTitle>
        </CardHeader>
        <CardContent>
          <WorkspaceInfoForm
            workspaceId={workspaceId}
            name={ctx.workspace.name}
            description={ctx.workspace.description}
            editable={isOwner}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ImageIcon className="size-4" />
            空間封面
          </CardTitle>
          <CardDescription>{isOwner ? "顯示在「我的收藏空間」列表；點選插圖或上傳照片，都會立即儲存。" : "只有擁有者可以更換封面。"}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={displayCover} alt="目前的空間封面" className="aspect-[3/1] w-full rounded-xl object-cover" />
          {isOwner ? (
            <>
              <div className="space-y-2">
                <p className="text-sm font-medium">選一張插圖</p>
                <CoverPresetPicker
                  key={coverKey}
                  workspaceId={workspaceId}
                  current={ctx.workspace.coverPreset}
                  hasUploaded={Boolean(ctx.workspace.coverImagePath)}
                />
              </div>
              <div className="space-y-2">
                <p className="text-sm font-medium">或上傳自己的照片</p>
                <InstantImageField
                  key={coverKey}
                  bucket={STORAGE_BUCKETS.media}
                  prefix={storagePaths.workspaceCover(workspaceId)}
                  preset="cover"
                  initialPath={ctx.workspace.coverImagePath}
                  initialUrl={coverUrl}
                  label="空間封面"
                  aspectClassName="aspect-[3/1]"
                  save={setWorkspaceCover.bind(null, workspaceId)}
                />
              </div>
            </>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>餐廳標籤</CardTitle>
          <CardDescription>
            {canManageTags ? "擁有者與管理員可以管理標籤；所有成員都能替餐廳加上標籤。" : "只有擁有者與管理員可以新增或修改標籤。"}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <TagManager workspaceId={workspaceId} tags={tags} editable={canManageTags} />
        </CardContent>
      </Card>

      <Card className="border-destructive/30">
        <CardHeader>
          <CardTitle>離開或刪除</CardTitle>
          <CardDescription>
            {isOwner
              ? "擁有者要離開前，請先到成員管理把其他人設為擁有者。刪除空間會移除所有資料。"
              : "離開後需要新的邀請才能再加入。"}
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap gap-3">
          <LeaveWorkspaceButton workspaceId={workspaceId} workspaceName={ctx.workspace.name} />
          {isOwner ? <DeleteWorkspaceButton workspaceId={workspaceId} workspaceName={ctx.workspace.name} /> : null}
        </CardContent>
      </Card>
    </div>
  );
}
