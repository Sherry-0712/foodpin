import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { Logo } from "@/components/common/logo";
import { WelcomeAvatarStep } from "@/components/presets/welcome-avatar-step";
import { defaultAvatarPreset } from "@/lib/constants/presets";
import { getCurrentUser } from "@/lib/data/session";
import { isSupabaseConfigured } from "@/lib/env";
import { routes } from "@/lib/routes";
import { getHomePath } from "@/lib/workspace/home";

export const metadata: Metadata = { title: "選一個頭像" };

/** 註冊後的第一步：選頭像或上傳照片（可略過） */
export default async function WelcomePage() {
  if (!isSupabaseConfigured) redirect(routes.home);
  const user = await getCurrentUser();
  if (!user) redirect(routes.login);
  if (!user.needsOnboarding) redirect(await getHomePath());

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-xl items-center px-5 py-4">
        <Logo href={routes.home} />
      </header>
      <main className="mx-auto max-w-xl space-y-6 px-5 pb-16 pt-4">
        <div className="space-y-1.5 text-center">
          <h1 className="text-2xl font-semibold tracking-tight">歡迎加入，{user.displayName}！</h1>
          <p className="text-sm text-muted-foreground">選一個頭像，朋友就能在收藏和紀錄裡認出你。之後隨時可以在「個人資料」更換。</p>
        </div>
        <WelcomeAvatarStep userId={user.id} skipPreset={defaultAvatarPreset(user.id)} />
      </main>
    </div>
  );
}
