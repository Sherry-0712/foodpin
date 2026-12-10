"use client";

import { useActionState } from "react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { updateProfile } from "@/lib/actions/auth";

import { FormField } from "./form-field";

export function ProfileForm({ displayName, email }: { displayName: string; email: string | null }) {
  const [state, action] = useActionState(updateProfile, null);
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <FormField id="displayName" label="顯示名稱" defaultValue={displayName} maxLength={40} required hint="同空間的成員會看到這個名字" errors={state?.fieldErrors?.displayName} />
      <FormField id="email" label="Email" defaultValue={email ?? ""} disabled readOnly />
      <SubmitButton pendingText="儲存中…">儲存</SubmitButton>
    </form>
  );
}
