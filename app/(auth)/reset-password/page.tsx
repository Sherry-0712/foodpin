import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { SetupRequired } from "@/components/auth/setup-required";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/env";
import { routes } from "@/lib/routes";
import { getCurrentUserId } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "重設密碼" };

/** 從重設密碼信的連結進來時，/auth/callback 已建立暫時的登入狀態 */
export default async function ResetPasswordPage() {
  if (!isSupabaseConfigured) {
    return (
      <AuthCard title="設定新密碼">
        <SetupRequired />
      </AuthCard>
    );
  }

  const userId = await getCurrentUserId();
  if (!userId) {
    return (
      <AuthCard title="連結已失效" description="重設密碼連結已過期或已使用過，請重新申請。">
        <Button asChild className="w-full">
          <Link href={routes.forgotPassword}>重新寄送重設連結</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard title="設定新密碼" description="請輸入新的密碼">
      <ResetPasswordForm />
    </AuthCard>
  );
}
