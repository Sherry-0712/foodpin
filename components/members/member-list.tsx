import { RoleBadge } from "@/components/workspace/role-badge";
import { UserAvatar } from "@/components/layout/user-avatar";
import type { WorkspaceMember } from "@/lib/data/workspaces";
import type { WorkspaceRole } from "@/lib/constants/restaurant";
import { formatDate } from "@/lib/format";

import { MemberRowActions } from "./member-row-actions";

export function MemberList({
  workspaceId,
  members,
  currentUserId,
  currentRole,
}: {
  workspaceId: string;
  members: WorkspaceMember[];
  currentUserId: string;
  currentRole: WorkspaceRole;
}) {
  const canManage = currentRole === "owner";

  return (
    <ul className="divide-y">
      {members.map((m) => {
        const isSelf = m.userId === currentUserId;
        return (
          <li key={m.id} className="flex flex-wrap items-center gap-3 py-3 first:pt-0 last:pb-0">
            <UserAvatar name={m.displayName} src={m.avatarUrl} className="size-10" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-medium">
                {m.displayName}
                {isSelf ? <span className="ml-1.5 text-xs font-normal text-muted-foreground">（你）</span> : null}
              </p>
              <p className="text-xs text-muted-foreground">{formatDate(m.joinedAt)} 加入</p>
            </div>
            {canManage ? (
              <MemberRowActions
                workspaceId={workspaceId}
                memberId={m.id}
                memberName={m.displayName}
                role={m.role}
                isSelf={isSelf}
              />
            ) : (
              <RoleBadge role={m.role} />
            )}
          </li>
        );
      })}
    </ul>
  );
}
