import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { LoginForm } from "@/components/auth/login-form";
import { SetupRequired } from "@/components/auth/setup-required";
import { firstParam, redirectIfSignedIn } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/env";
import { routes, safeRedirectPath } from "@/lib/routes";

export const metadata: Metadata = { title: "登入" };

const ERROR_MESSAGES: Record<string, string> = {
  auth_callback_failed: "驗證連結已失效或已使用過，請重新登入或重新寄送。",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = firstParam(params.next);
  await redirectIfSignedIn(next);

  const safeNext = next ? safeRedirectPath(next, "") : "";
  const error = firstParam(params.error);
  const signupHref = safeNext ? `${routes.signup}?next=${encodeURIComponent(safeNext)}` : routes.signup;

  return (
    <AuthCard
      title="歡迎回來"
      description={safeNext.startsWith("/invite/") ? "登入後即可加入朋友的收藏空間" : "登入後繼續和朋友一起收藏餐廳與景點"}
      footer={
        <>
          還沒有帳號？{" "}
          <Link href={signupHref} className="font-medium text-primary hover:underline">
            建立帳號
          </Link>
        </>
      }
    >
      {isSupabaseConfigured ? (
        <LoginForm next={safeNext} initialError={error ? ERROR_MESSAGES[error] : undefined} />
      ) : (
        <SetupRequired />
      )}
    </AuthCard>
  );
}
