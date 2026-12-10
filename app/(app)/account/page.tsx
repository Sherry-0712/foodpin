import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, KeyRound, LogOut, UserRound } from "lucide-react";
import { redirect } from "next/navigation";

import { ProfileForm } from "@/components/auth/profile-form";
import { EmptyState } from "@/components/common/empty-state";
import { Logo } from "@/components/common/logo";
import { PageHeader } from "@/components/common/page-header";
import { InstantImageField } from "@/components/forms/instant-image-field";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { signOut } from "@/lib/actions/auth";
import { setAvatar } from "@/lib/actions/images";
import { getCurrentUser } from "@/lib/data/session";
import { STORAGE_BUCKETS, storagePaths } from "@/lib/images/constants";
import { isSupabaseConfigured } from "@/lib/env";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "個人資料" };

export default async function AccountPage() {
  if (!isSupabaseConfigured) {
    return (
      <main className="mx-auto max-w-3xl space-y-6 px-5 py-10">
        <EmptyState icon={UserRound} title="預覽模式" description="設定 Supabase 後即可編輯個人資料。" />
      </main>
    );
  }

  const user = await getCurrentUser();
  if (!user) redirect(routes.login);

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
        <Logo href={routes.home} />
        <Button asChild variant="ghost" size="sm">
          <Link href={routes.home}>
            <ArrowLeft />
            返回
          </Link>
        </Button>
      </header>
      <main className="mx-auto max-w-3xl space-y-6 px-5 pb-16">
        <PageHeader title="個人資料" />
        <Card>
          <CardHeader className="flex flex-row items-center gap-4">
            <div className="w-24 shrink-0">
              <InstantImageField
                bucket={STORAGE_BUCKETS.avatars}
                prefix={storagePaths.avatar(user.id)}
                preset="avatar"
                initialPath={user.avatarPath}
                initialUrl={user.avatarUrl}
                label="頭像"
                aspectClassName="aspect-square rounded-full"
                compact
                save={setAvatar}
              />
            </div>
            <div>
              <CardTitle>{user.displayName}</CardTitle>
              <CardDescription>{user.email}</CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ProfileForm displayName={user.displayName} email={user.email} />
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="size-4" />
              密碼
            </CardTitle>
            <CardDescription>我們會寄一封重設密碼的信到你的 Email。</CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link href={routes.forgotPassword}>變更密碼</Link>
            </Button>
          </CardContent>
        </Card>
        <form action={signOut}>
          <Button type="submit" variant="outline" className="w-full">
            <LogOut />
            登出
          </Button>
        </form>
      </main>
    </div>
  );
}
