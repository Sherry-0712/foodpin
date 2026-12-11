"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { toast } from "sonner";

import { InstantImageField } from "@/components/forms/instant-image-field";
import { Button } from "@/components/ui/button";
import { setAvatar, setAvatarPreset } from "@/lib/actions/images";
import { AVATAR_PRESETS, avatarPresetSrc, type AvatarPreset } from "@/lib/constants/presets";
import { STORAGE_BUCKETS, storagePaths } from "@/lib/images/constants";

import { PresetGrid } from "./preset-grid";

const OPTIONS = AVATAR_PRESETS.map((p) => ({ ...p, src: avatarPresetSrc(p.id) }));

export function WelcomeAvatarStep({ userId, skipPreset }: { userId: string; skipPreset: AvatarPreset }) {
  const router = useRouter();
  const [chosen, setChosen] = useState<string | null>(null);
  const [pending, start] = useTransition();

  function finish(preset: string) {
    start(async () => {
      const r = await setAvatarPreset(preset);
      if (!r.ok) {
        toast.error(r.message);
        return;
      }
      // 重新整理後頁面會自動導向首頁
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={avatarPresetSrc((chosen as AvatarPreset | null) ?? skipPreset)}
          alt="預覽頭像"
          className="size-28 rounded-full shadow-md ring-4 ring-card"
        />
      </div>

      <PresetGrid options={OPTIONS} value={chosen} onChange={setChosen} shape="circle" disabled={pending} label="預設頭像" />

      <div className="flex flex-col gap-2 sm:flex-row-reverse">
        <Button className="sm:flex-1" disabled={!chosen || pending} onClick={() => chosen && finish(chosen)}>
          {pending ? "儲存中…" : chosen ? "就選這個，開始使用" : "請先選一個頭像"}
        </Button>
        <Button variant="ghost" className="sm:flex-1" disabled={pending} onClick={() => finish(skipPreset)}>
          略過，幫我隨機選
        </Button>
      </div>

      <div className="flex items-center gap-4 rounded-2xl border border-dashed p-4">
        <div className="w-20 shrink-0">
          <InstantImageField
            bucket={STORAGE_BUCKETS.avatars}
            prefix={storagePaths.avatar(userId)}
            preset="avatar"
            initialPath={null}
            initialUrl={null}
            label="頭像"
            aspectClassName="aspect-square rounded-full"
            compact
            save={setAvatar}
          />
        </div>
        <p className="text-sm text-muted-foreground">想用自己的照片？點左邊上傳，上傳完成就會直接進入網站。</p>
      </div>
    </div>
  );
}
