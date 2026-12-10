"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { acceptInvitation } from "@/lib/actions/invitations";

export function AcceptInviteForm({ code }: { code: string }) {
  const [state, action] = useActionState(acceptInvitation, null);
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="code" value={code} />
      <FormMessage state={state} />
      <SubmitButton className="w-full" size="lg" pendingText="加入中…">
        加入這個空間
      </SubmitButton>
    </form>
  );
}
