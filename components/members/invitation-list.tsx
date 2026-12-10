import { Ban, Link2, RotateCcw, Trash2 } from "lucide-react";

import { CopyButton } from "@/components/common/copy-button";
import { ActionForm } from "@/components/forms/action-form";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { deleteInvitation, setInvitationActive } from "@/lib/actions/invitations";
import { getInvitationState, type WorkspaceInvitation } from "@/lib/data/workspaces";
import { formatTimeLeft } from "@/lib/format";
import { routes } from "@/lib/routes";

const STATE_BADGE = {
  active: { label: "可使用", variant: "visited" },
  inactive: { label: "已停用", variant: "rejected" },
  expired: { label: "已過期", variant: "rejected" },
  exhausted: { label: "已用完", variant: "want" },
} as const;

export function InvitationList({
  workspaceId,
  invitations,
}: {
  workspaceId: string;
  invitations: WorkspaceInvitation[];
}) {
  if (invitations.length === 0) {
    return (
      <p className="rounded-xl border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
        還沒有邀請。產生後，把連結傳給朋友就能加入。
      </p>
    );
  }

  return (
    <ul className="space-y-3">
      {invitations.map((inv) => {
        const state = getInvitationState(inv);
        const badge = STATE_BADGE[state];
        const usable = state === "active";
        return (
          <li key={inv.id} className="rounded-xl border bg-card p-4">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
              <code className="rounded-md bg-muted px-2 py-1 font-mono text-base font-semibold tracking-wider">
                {inv.code}
              </code>
              <Badge variant={badge.variant}>{badge.label}</Badge>
              <span className="text-xs text-muted-foreground">
                已使用 {inv.usedCount}
                {inv.maxUses !== null ? ` / ${inv.maxUses}` : ""} 次
                {state === "active" ? `・${formatTimeLeft(inv.expiresAt)}` : ""}
                {inv.createdByName ? `・${inv.createdByName} 建立` : ""}
              </span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {usable ? (
                <>
                  <CopyButton value={routes.invite(inv.code)} label="複製邀請連結" successMessage="已複製邀請連結" />
                  <CopyButton value={inv.code} label="複製邀請碼" successMessage="已複製邀請碼" variant="ghost" />
                </>
              ) : null}
              {inv.isActive ? (
                state === "active" ? (
                  <ActionForm action={setInvitationActive} fields={{ workspaceId, invitationId: inv.id, active: "false" }}>
                    <Button type="submit" variant="ghost" size="sm">
                      <Ban />
                      停用
                    </Button>
                  </ActionForm>
                ) : null
              ) : (
                <ActionForm action={setInvitationActive} fields={{ workspaceId, invitationId: inv.id, active: "true" }}>
                  <Button type="submit" variant="ghost" size="sm">
                    <RotateCcw />
                    重新啟用
                  </Button>
                </ActionForm>
              )}
              <ActionForm action={deleteInvitation} fields={{ workspaceId, invitationId: inv.id }}>
                <Button type="submit" variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                  <Trash2 />
                  刪除
                </Button>
              </ActionForm>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

export function InvitationHelp() {
  return (
    <p className="flex items-start gap-2 text-xs text-muted-foreground">
      <Link2 className="mt-0.5 size-3.5 shrink-0" />
      朋友打開連結後登入（或註冊），就會加入這個空間並成為「成員」。邀請碼不會透露空間內的任何資料。
    </p>
  );
}
