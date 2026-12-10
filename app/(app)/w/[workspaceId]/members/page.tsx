import type { Metadata } from "next";
import { Users } from "lucide-react";

import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { CreateInvitationForm } from "@/components/members/create-invitation-form";
import { InvitationHelp, InvitationList } from "@/components/members/invitation-list";
import { MemberList } from "@/components/members/member-list";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { getWorkspaceInvitations, getWorkspaceMembers } from "@/lib/data/workspaces";
import { requireWorkspace } from "@/lib/workspace/page-context";

export const metadata: Metadata = { title: "成員管理" };

export default async function MembersPage({ params }: PageProps<"/w/[workspaceId]/members">) {
  const { workspaceId } = await params;
  const ctx = await requireWorkspace(workspaceId);

  if (ctx.preview) {
    return (
      <div className="space-y-5">
        <PageHeader title="成員管理" description="查看成員、產生邀請連結與管理角色" />
        <EmptyState icon={Users} title="預覽模式" description="設定 Supabase 後即可邀請朋友。" />
      </div>
    );
  }

  const canInvite = ctx.role === "owner" || ctx.role === "admin";
  const [members, invitations] = await Promise.all([
    getWorkspaceMembers(workspaceId),
    canInvite ? getWorkspaceInvitations(workspaceId) : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="成員管理"
        description={`${members.length} / ${ctx.workspace.maxMembers} 位成員`}
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr] lg:items-start">
        <Card>
          <CardHeader>
            <CardTitle>成員</CardTitle>
            <CardDescription>
              {ctx.role === "owner" ? "你是擁有者，可以變更角色與移除成員。" : "只有擁有者可以變更角色與移除成員。"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <MemberList workspaceId={workspaceId} members={members} currentUserId={ctx.userId} currentRole={ctx.role} />
          </CardContent>
        </Card>

        {canInvite ? (
          <Card>
            <CardHeader>
              <CardTitle>邀請朋友</CardTitle>
              <CardDescription>產生邀請連結或邀請碼，複製後傳給朋友。</CardDescription>
            </CardHeader>
            <CardContent className="space-y-5">
              <CreateInvitationForm workspaceId={workspaceId} />
              <InvitationHelp />
              <InvitationList workspaceId={workspaceId} invitations={invitations} />
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardHeader>
              <CardTitle>邀請朋友</CardTitle>
              <CardDescription>想邀請朋友加入？請擁有者或管理員產生邀請連結。</CardDescription>
            </CardHeader>
          </Card>
        )}
      </div>

      <RoleGuide />
    </div>
  );
}

function RoleGuide() {
  const rows = [
    ["擁有者", "管理空間、變更角色、移除成員、刪除空間，以及管理員的所有權限"],
    ["管理員", "產生邀請、管理標籤、刪除餐廳，以及成員的所有權限"],
    ["成員", "新增與編輯餐廳、留下自己的用餐紀錄"],
  ];
  return (
    <section className="rounded-2xl border bg-card/60 p-5">
      <h2 className="mb-3 text-sm font-semibold">角色說明</h2>
      <dl className="grid gap-2 text-sm sm:grid-cols-3">
        {rows.map(([role, desc]) => (
          <div key={role}>
            <dt className="font-medium">{role}</dt>
            <dd className="text-muted-foreground">{desc}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
