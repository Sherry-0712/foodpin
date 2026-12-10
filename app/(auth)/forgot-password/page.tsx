import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";
import { SetupRequired } from "@/components/auth/setup-required";
import { isSupabaseConfigured } from "@/lib/env";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "忘記密碼" };

export default function ForgotPasswordPage() {
  return (
    <AuthCard
      title="忘記密碼"
      description="輸入註冊時的 Email，我們會寄送重設密碼連結"
      footer={
        <Link href={routes.login} className="font-medium text-primary hover:underline">
          返回登入
        </Link>
      }
    >
      {isSupabaseConfigured ? <ForgotPasswordForm /> : <SetupRequired />}
    </AuthCard>
  );
}
