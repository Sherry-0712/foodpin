import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, Ticket, Users } from "lucide-react";

import { AuthCard } from "@/components/auth/auth-card";
import { SetupRequired } from "@/components/auth/setup-required";
import { Logo } from "@/components/common/logo";
import { AcceptInviteForm } from "@/components/invite/accept-invite-form";
import { Button } from "@/components/ui/button";
import { INVITATION_STATUS_MESSAGES, type InvitationStatus } from "@/lib/database/errors";
import { isSupabaseConfigured } from "@/lib/env";
import { routes } from "@/lib/routes";
import { createClient, getCurrentUserId } from "@/lib/supabase/server";
import { inviteCodeSchema } from "@/lib/validation/workspace";

export const metadata: Metadata = { title: "加入收藏空間", robots: { index: false } };

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col items-center px-4 py-10">
      <Logo className="mb-8" />
      {children}
    </div>
  );
}

function InvalidInvite({ message }: { message: string }) {
  return (
    <AuthCard title="無法使用這個邀請">
      <div className="space-y-4">
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
          {message}
        </p>
        <Button asChild variant="outline" className="w-full">
          <Link href={routes.workspaces}>回到我的收藏空間</Link>
        </Button>
      </div>
    </AuthCard>
  );
}

/**
 * 邀請連結落地頁
 * - 未登入：只顯示「登入／註冊後加入」，不查詢任何空間資料
 * - 已登入：呼叫 preview_invitation（伺服器端驗證），有效時才顯示空間名稱
 */
export default async function InvitePage({ params }: PageProps<"/invite/[code]">) {
  const { code: rawCode } = await params;
  const parsed = inviteCodeSchema.safeParse(decodeURIComponent(rawCode));

  if (!isSupabaseConfigured) {
    return (
      <Shell>
        <AuthCard title="加入收藏空間">
          <SetupRequired />
        </AuthCard>
      </Shell>
    );
  }

  if (!parsed.success) {
    return (
      <Shell>
        <InvalidInvite message={INVITATION_STATUS_MESSAGES.not_found} />
      </Shell>
    );
  }
  const code = parsed.data;
  const invitePath = routes.invite(code);

  const userId = await getCurrentUserId();
  if (!userId) {
    const next = encodeURIComponent(invitePath);
    return (
      <Shell>
        <AuthCard title="你收到一個收藏空間邀請" description="登入或建立帳號後，就能加入朋友的共同收藏。">
          <div className="space-y-3">
            <div className="flex items-center justify-center py-2">
              <div className="flex size-14 items-center justify-center rounded-full bg-accent text-accent-foreground">
                <Ticket className="size-6" />
              </div>
            </div>
            <Button asChild className="w-full" size="lg">
              <Link href={`${routes.login}?next=${next}`}>登入後加入</Link>
            </Button>
            <Button asChild variant="outline" className="w-full">
              <Link href={`${routes.signup}?next=${next}`}>建立新帳號</Link>
            </Button>
          </div>
        </AuthCard>
      </Shell>
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("preview_invitation", { p_code: code });
  const preview = data?.[0];
  const status = (error ? "not_found" : (preview?.status ?? "not_found")) as InvitationStatus;

  if (status === "already_member" && preview?.workspace_id) {
    return (
      <Shell>
        <AuthCard title={preview.workspace_name ?? "收藏空間"} description={INVITATION_STATUS_MESSAGES.already_member}>
          <Button asChild className="w-full">
            <Link href={routes.workspace(preview.workspace_id)}>前往空間</Link>
          </Button>
        </AuthCard>
      </Shell>
    );
  }

  if (status !== "valid" || !preview) {
    return (
      <Shell>
        <InvalidInvite message={INVITATION_STATUS_MESSAGES[status] ?? INVITATION_STATUS_MESSAGES.not_found} />
      </Shell>
    );
  }

  return (
    <Shell>
      <AuthCard title="加入收藏空間" description="朋友邀請你一起收藏餐廳與景點">
        <div className="space-y-5">
          <div className="rounded-xl bg-muted/60 p-4 text-center">
            <div className="mx-auto mb-3 flex size-14 items-center justify-center rounded-xl bg-accent text-2xl font-semibold text-accent-foreground">
              {preview.workspace_name.charAt(0)}
            </div>
            <p className="text-lg font-semibold">{preview.workspace_name}</p>
            <p className="mt-1 inline-flex items-center gap-1 text-sm text-muted-foreground">
              <Users className="size-4" />
              {preview.member_count} 位成員
            </p>
          </div>
          <AcceptInviteForm code={code} />
        </div>
      </AuthCard>
    </Shell>
  );
}
