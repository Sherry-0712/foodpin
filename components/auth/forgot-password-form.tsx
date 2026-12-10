"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { requestPasswordReset } from "@/lib/actions/auth";

import { FormField } from "./form-field";

export function ForgotPasswordForm() {
  const [state, action] = useActionState(requestPasswordReset, null);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage state={state} />
      {state?.ok ? null : (
        <>
          <FormField id="email" label="Email" type="email" autoComplete="email" inputMode="email" required errors={state?.fieldErrors?.email} />
          <SubmitButton className="w-full" pendingText="寄送中…">
            寄送重設連結
          </SubmitButton>
        </>
      )}
    </form>
  );
}
