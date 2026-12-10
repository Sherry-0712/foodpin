import Link from "next/link";
import { redirect } from "next/navigation";
import { Heart, Map as MapIcon, Users } from "lucide-react";

import { Logo } from "@/components/common/logo";
import { Button } from "@/components/ui/button";
import { isSupabaseConfigured } from "@/lib/env";
import { routes } from "@/lib/routes";
import { getCurrentUserId } from "@/lib/supabase/server";
import { getHomePath } from "@/lib/workspace/home";

const features = [
  { icon: Heart, title: "貼上 Reels 就收藏", text: "看到想吃的 IG Reels，貼上網址、補上店名，就存進共同清單。" },
  { icon: Users, title: "和朋友共用空間", text: "大學朋友、家人、另一半，各自一個收藏空間，資料互不混用。" },
  { icon: MapIcon, title: "地圖一眼看完", text: "所有收藏標在地圖上，點一下就用 Google Maps 導航過去。" },
];

export default async function HomePage() {
  if (isSupabaseConfigured && (await getCurrentUserId())) {
    redirect(await getHomePath());
  }

  return (
    <div className="min-h-dvh">
      <header className="mx-auto flex max-w-5xl items-center justify-between px-5 py-5">
        <Logo />
        <Button asChild variant="ghost" size="sm">
          <Link href={routes.login}>登入</Link>
        </Button>
      </header>

      <main className="mx-auto max-w-5xl px-5 pb-20">
        <section className="py-14 text-center sm:py-24">
          <p className="mb-4 inline-flex rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-foreground">
            多人共同美食收藏
          </p>
          <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">
            <span className="inline-block">一起收藏，</span>
            <span className="inline-block text-primary">約好一起吃。</span>
          </h1>
          <p className="mx-auto mt-5 max-w-md text-muted-foreground">
            把朋友傳來的餐廳 Reels 收在同一個地方，依縣市整理、在地圖上規劃，吃完再一起留下心得。
          </p>
          <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
            <Button asChild size="lg">
              <Link href={routes.signup}>免費建立帳號</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link href={isSupabaseConfigured ? routes.login : routes.workspace("preview")}>
                {isSupabaseConfigured ? "我已經有帳號" : "預覽介面"}
              </Link>
            </Button>
          </div>
        </section>

        <section className="grid gap-4 sm:grid-cols-3">
          {features.map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-2xl border bg-card p-6">
              <div className="mb-4 flex size-10 items-center justify-center rounded-xl bg-sidebar-active text-primary">
                <Icon className="size-5" />
              </div>
              <h2 className="font-semibold">{title}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">{text}</p>
            </div>
          ))}
        </section>
      </main>
    </div>
  );
}
