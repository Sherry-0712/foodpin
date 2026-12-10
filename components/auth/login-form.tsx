"use client";

import Link from "next/link";
import { useActionState } from "react";

import { FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
import { signIn } from "@/lib/actions/auth";
import { routes } from "@/lib/routes";

import { FormField } from "./form-field";

export function LoginForm({ next, initialError }: { next?: string; initialError?: string }) {
  const [state, action] = useActionState(
    signIn,
    initialError ? { ok: false, message: initialError } : null,
  );
  return (
    <form action={action} className="space-y-4" noValidate>
      <input type="hidden" name="next" value={next ?? ""} />
      <FormMessage state={state} />
      <FormField id="email" label="Email" type="email" autoComplete="email" inputMode="email" required errors={state?.fieldErrors?.email} />
      <div className="space-y-2">
        <FormField id="password" label="密碼" type="password" autoComplete="current-password" required errors={state?.fieldErrors?.password} />
        <div className="text-right">
          <Link href={routes.forgotPassword} className="text-xs text-muted-foreground hover:text-primary">
            忘記密碼？
          </Link>
        </div>
      </div>
      <SubmitButton className="w-full" pendingText="登入中…">
        登入
      </SubmitButton>
    </form>
  );
}
