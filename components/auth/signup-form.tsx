"use client";

import { MailCheck } from "lucide-react";
import { useActionState } from "react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { signUp } from "@/lib/actions/auth";

import { FormField } from "./form-field";

export function SignupForm({ next }: { next?: string }) {
  const [state, action] = useActionState(signUp, null);

  if (state?.ok) {
    return (
      <div className="space-y-3 py-2 text-center">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-status-visited/15 text-[#3f6b5f]">
          <MailCheck className="size-6" />
        </div>
        <p className="font-medium">請到信箱完成驗證</p>
        <p className="text-sm text-muted-foreground">{state.message}</p>
        <p className="text-xs text-muted-foreground">沒收到的話，請檢查垃圾郵件匣。</p>
      </div>
    );
  }

  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <FormMessage state={state} />
      <FormField id="displayName" label="顯示名稱" autoComplete="nickname" maxLength={40} required hint="朋友會看到這個名字" errors={state?.fieldErrors?.displayName} />
      <FormField id="email" label="Email" type="email" autoComplete="email" inputMode="email" required errors={state?.fieldErrors?.email} />
      <FormField id="password" label="密碼" type="password" autoComplete="new-password" minLength={8} required hint="至少 8 個字元" errors={state?.fieldErrors?.password} />
      <SubmitButton className="w-full" pendingText="建立中…">
        建立帳號
      </SubmitButton>
    </form>
  );
}
