import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/auth-card";
import { SetupRequired } from "@/components/auth/setup-required";
import { SignupForm } from "@/components/auth/signup-form";
import { firstParam, redirectIfSignedIn } from "@/lib/auth/guards";
import { isSupabaseConfigured } from "@/lib/env";
import { routes, safeRedirectPath } from "@/lib/routes";

export const metadata: Metadata = { title: "建立帳號" };

export default async function SignupPage({ searchParams }: PageProps<"/signup">) {
  const params = await searchParams;
  const next = firstParam(params.next);
  await redirectIfSignedIn(next);
  const safeNext = next ? safeRedirectPath(next, "") : "";
  const loginHref = safeNext ? `${routes.login}?next=${encodeURIComponent(safeNext)}` : routes.login;

  return (
    <AuthCard
      title="建立帳號"
      description="建立帳號後就能開始收藏，或加入朋友的收藏空間"
      footer={
        <>
          已經有帳號？{" "}
          <Link href={loginHref} className="font-medium text-primary hover:underline">
            登入
          </Link>
        </>
      }
    >
      {isSupabaseConfigured ? <SignupForm next={safeNext} /> : <SetupRequired />}
    </AuthCard>
  );
}
