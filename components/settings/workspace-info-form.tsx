"use client";

import { useActionState } from "react";

import { FormField } from "@/components/auth/form-field";
import { FieldError, FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { updateWorkspace } from "@/lib/actions/workspace";

export function WorkspaceInfoForm({
  workspaceId,
  name,
  description,
  editable,
}: {
  workspaceId: string;
  name: string;
  description: string | null;
  editable: boolean;
}) {
  const [state, action] = useActionState(updateWorkspace, null);
  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <FormMessage state={state} />
      <FormField id="name" label="空間名稱" defaultValue={name} maxLength={50} required disabled={!editable} errors={state?.fieldErrors?.name} />
      <div className="space-y-2">
        <Label htmlFor="description">描述</Label>
        <Textarea id="description" name="description" defaultValue={description ?? ""} maxLength={500} rows={3} disabled={!editable} />
        <FieldError errors={state?.fieldErrors?.description} />
      </div>
      {editable ? (
        <SubmitButton pendingText="儲存中…">儲存</SubmitButton>
      ) : (
        <p className="text-xs text-muted-foreground">只有擁有者可以修改空間資料。</p>
      )}
    </form>
  );
}
