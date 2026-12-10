"use client";

import { UserMinus } from "lucide-react";
import { useState } from "react";

import { ActionForm } from "@/components/forms/action-form";
import { SubmitButton } from "@/components/forms/submit-button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { removeMember, updateMemberRole } from "@/lib/actions/members";
import { WORKSPACE_ROLE_LABEL, WORKSPACE_ROLES, type WorkspaceRole } from "@/lib/constants/restaurant";

/** 擁有者才看得到：變更角色、移除成員 */
export function MemberRowActions({
  workspaceId,
  memberId,
  memberName,
  role,
  isSelf,
}: {
  workspaceId: string;
  memberId: string;
  memberName: string;
  role: WorkspaceRole;
  isSelf: boolean;
}) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  // 變更失敗（例如最後一位擁有者不能降級）時，把選單還原為實際角色
  const [selected, setSelected] = useState<WorkspaceRole>(role);
  const [prevRole, setPrevRole] = useState(role);
  if (prevRole !== role) {
    setPrevRole(role);
    setSelected(role);
  }

  return (
    <div className="flex items-center gap-2">
      <ActionForm action={updateMemberRole} fields={{ workspaceId, memberId }} onError={() => setSelected(role)}>
        <NativeSelect
          name="role"
          value={selected}
          aria-label={`${memberName} 的角色`}
          className="h-9 w-28"
          onChange={(e) => {
            setSelected(e.currentTarget.value as WorkspaceRole);
            e.currentTarget.form?.requestSubmit();
          }}
        >
          {WORKSPACE_ROLES.map((r) => (
            <option key={r} value={r}>
              {WORKSPACE_ROLE_LABEL[r]}
            </option>
          ))}
        </NativeSelect>
      </ActionForm>

      {isSelf ? null : (
        <AlertDialog open={confirmOpen} onOpenChange={setConfirmOpen}>
          <AlertDialogTrigger asChild>
            <Button variant="ghost" size="icon" className="size-9 text-muted-foreground hover:text-destructive" aria-label={`移除 ${memberName}`}>
              <UserMinus />
            </Button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>移除 {memberName}？</AlertDialogTitle>
              <AlertDialogDescription>
                移除後對方將無法查看這個空間。對方新增的餐廳會保留，個人的用餐紀錄也會保留。
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>取消</AlertDialogCancel>
              <ActionForm action={removeMember} fields={{ workspaceId, memberId }} onSuccess={() => setConfirmOpen(false)}>
                <SubmitButton variant="destructive" className="w-full sm:w-auto" pendingText="移除中…">
                  移除成員
                </SubmitButton>
              </ActionForm>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      )}
    </div>
  );
}
