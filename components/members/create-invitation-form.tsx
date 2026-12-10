"use client";

import { Plus } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

import { SubmitButton } from "@/components/forms/submit-button";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { createInvitation } from "@/lib/actions/invitations";

export function CreateInvitationForm({ workspaceId }: { workspaceId: string }) {
  const [state, action] = useActionState(createInvitation, null);
  const lastAt = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!state?.at || state.at === lastAt.current) return;
    lastAt.current = state.at;
    if (state.ok) toast.success(state.message);
    else toast.error(state.message);
  }, [state]);

  return (
    <form action={action} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
      <input type="hidden" name="workspaceId" value={workspaceId} />
      <div className="space-y-2">
        <Label htmlFor="expiresInDays">有效期限</Label>
        <NativeSelect id="expiresInDays" name="expiresInDays" defaultValue="7">
          <option value="1">1 天</option>
          <option value="3">3 天</option>
          <option value="7">7 天</option>
          <option value="30">30 天</option>
        </NativeSelect>
      </div>
      <div className="space-y-2">
        <Label htmlFor="maxUses">可使用次數</Label>
        <NativeSelect id="maxUses" name="maxUses" defaultValue="5">
          <option value="1">1 次</option>
          <option value="5">5 次</option>
          <option value="10">10 次</option>
          <option value="unlimited">不限次數</option>
        </NativeSelect>
      </div>
      <SubmitButton pendingText="建立中…">
        <Plus />
        產生邀請
      </SubmitButton>
    </form>
  );
}
