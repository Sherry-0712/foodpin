import type { Metadata } from "next";
import Link from "next/link";
import { LayoutGrid, Plus } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { Logo } from "@/components/common/logo";
import { PageHeader } from "@/components/common/page-header";
import { SetupNotice } from "@/components/common/setup-notice";
import { UserMenu } from "@/components/layout/user-menu";
import { Button } from "@/components/ui/button";
import { CreateWorkspaceDialog } from "@/components/workspace/create-workspace-dialog";
import { JoinWorkspaceDialog } from "@/components/workspace/join-workspace-dialog";
import { WorkspaceCard } from "@/components/workspace/workspace-card";
import { firstParam } from "@/lib/auth/guards";
import { getCurrentUser } from "@/lib/data/session";
import { getMyWorkspaces } from "@/lib/data/workspaces";
import { isSupabaseConfigured } from "@/lib/env";
import { STORAGE_BUCKETS } from "@/lib/images/constants";
import { routes } from "@/lib/routes";
import { signPaths } from "@/lib/storage/server";

export const metadata: Metadata = { title: "我的收藏空間" };

export default async function WorkspacesPage({ searchParams }: PageProps<"/workspaces">) {
  const params = await searchParams;
  const openCreate = firstParam(params.create) === "1";

  if (!isSupabaseConfigured) {
    return (
      <div className="min-h-dvh">
        <SetupNotice />
        <header className="mx-auto flex max-w-5xl items-center px-5 py-5">
          <Logo href={routes.workspaces} />
        </header>
        <main className="mx-auto max-w-5xl space-y-6 px-5 pb-16">
          <PageHeader title="我的收藏空間" description="每個空間有獨立的餐廳收藏、地圖與成員。" />
          <EmptyState
            icon={LayoutGrid}
            title="預覽模式"
            description="設定 Supabase 後即可建立與加入收藏空間。"
            action={
              <Button asChild variant="outline">
                <Link href={routes.workspace("preview")}>看看空間內的介面</Link>
              </Button>
            }
          />
        </main>
      </div>
    );
  }

  const [workspaces, user] = await Promise.all([getMyWorkspaces(), getCurrentUser()]);
  const covers = await signPaths(STORAGE_BUCKETS.media, workspaces.map((w) => w.coverImagePath));

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-4">
        <Logo href={routes.workspaces} />
        {user ? <UserMenu user={{ displayName: user.displayName, email: user.email, avatarUrl: user.avatarUrl }} /> : null}
      </header>
      <main className="mx-auto max-w-5xl space-y-6 px-5 pb-16">
        <PageHeader
          title="我的收藏空間"
          description="每個空間有獨立的餐廳收藏、地圖與成員。"
          actions={
            <>
              <JoinWorkspaceDialog />
              <CreateWorkspaceDialog defaultOpen={openCreate} />
            </>
          }
        />

        {workspaces.length === 0 ? (
          <EmptyState
            illustration="collection"
            title={user ? `嗨 ${user.displayName}，還沒有收藏空間` : "還沒有收藏空間"}
            description="建立一個自己的收藏空間，或用朋友給的邀請碼加入他們的空間。"
            action={
              <CreateWorkspaceDialog
                trigger={
                  <Button>
                    <Plus />
                    建立第一個空間
                  </Button>
                }
              />
            }
          />
        ) : (
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workspaces.map((ws) => (
              <li key={ws.id}>
                <WorkspaceCard workspace={ws} coverUrl={covers.get(ws.coverImagePath ?? "")} />
              </li>
            ))}
          </ul>
        )}
      </main>
    </div>
  );
}
