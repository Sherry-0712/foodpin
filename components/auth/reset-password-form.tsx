"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { updatePassword } from "@/lib/actions/auth";

import { FormField } from "./form-field";

export function ResetPasswordForm() {
  const [state, action] = useActionState(updatePassword, null);
  return (
    <form action={action} className="space-y-4" noValidate>
      <FormMessage state={state} />
      <FormField id="password" label="新密碼" type="password" autoComplete="new-password" minLength={8} required hint="至少 8 個字元" errors={state?.fieldErrors?.password} />
      <FormField id="confirmPassword" label="確認新密碼" type="password" autoComplete="new-password" minLength={8} required errors={state?.fieldErrors?.confirmPassword} />
      <SubmitButton className="w-full" pendingText="更新中…">
        更新密碼
      </SubmitButton>
    </form>
  );
}
