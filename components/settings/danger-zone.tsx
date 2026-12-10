"use client";

import { LogOut, Trash2 } from "lucide-react";
import { useActionState, useState } from "react";

import { FormField } from "@/components/auth/form-field";
import { FormMessage } from "@/components/forms/form-message";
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
import { deleteWorkspace, leaveWorkspace } from "@/lib/actions/workspace";

export function LeaveWorkspaceButton({ workspaceId, workspaceName }: { workspaceId: string; workspaceName: string }) {
  const [state, action] = useActionState(leaveWorkspace, null);
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline">
          <LogOut />
          離開空間
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>離開「{workspaceName}」？</AlertDialogTitle>
          <AlertDialogDescription>
            離開後將無法查看這個空間的餐廳與紀錄。你新增的餐廳與用餐紀錄會保留給其他成員。之後需要新的邀請才能再加入。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form action={action} className="space-y-4">
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <FormMessage state={state} />
          <AlertDialogFooter>
            <AlertDialogCancel type="button">取消</AlertDialogCancel>
            <SubmitButton variant="destructive" pendingText="處理中…">
              離開空間
            </SubmitButton>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function DeleteWorkspaceButton({ workspaceId, workspaceName }: { workspaceId: string; workspaceName: string }) {
  const [state, action] = useActionState(deleteWorkspace, null);
  const [typed, setTyped] = useState("");
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">
          <Trash2 />
          刪除空間
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>永久刪除「{workspaceName}」？</AlertDialogTitle>
          <AlertDialogDescription>
            所有餐廳、用餐紀錄、標籤、邀請都會一併刪除，所有成員都無法再查看，而且無法復原。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form action={action} className="space-y-4">
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <FormMessage state={state} />
          <FormField
            id="confirmName"
            label={`請輸入「${workspaceName}」確認`}
            autoComplete="off"
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            errors={state?.fieldErrors?.confirmName}
          />
          <AlertDialogFooter>
            <AlertDialogCancel type="button">取消</AlertDialogCancel>
            <SubmitButton variant="destructive" disabled={typed.trim() !== workspaceName} pendingText="刪除中…">
              永久刪除
            </SubmitButton>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
