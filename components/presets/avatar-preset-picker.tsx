"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { setAvatarPreset } from "@/lib/actions/images";
import { AVATAR_PRESETS, avatarPresetSrc } from "@/lib/constants/presets";

import { PresetGrid } from "./preset-grid";

const OPTIONS = AVATAR_PRESETS.map((p) => ({ ...p, src: avatarPresetSrc(p.id) }));

/** 點一下就套用預設頭像（會取代已上傳的照片） */
export function AvatarPresetPicker({
  current,
  hasUploaded,
  onSaved,
}: {
  current: string | null;
  /** 目前使用上傳的照片：此時不標示任何預設頭像為已選 */
  hasUploaded: boolean;
  onSaved?: () => void;
}) {
  const [value, setValue] = useState<string | null>(hasUploaded ? null : current);
  const [pending, start] = useTransition();

  function pick(id: string) {
    if (id === value) return;
    if (hasUploaded && !confirm("改用預設頭像後，已上傳的照片會被移除。確定要更換嗎？")) return;
    const previous = value;
    setValue(id);
    start(async () => {
      const r = await setAvatarPreset(id);
      if (!r.ok) {
        setValue(previous);
        toast.error(r.message);
        return;
      }
      toast.success("頭像已更新");
      onSaved?.();
    });
  }

  return <PresetGrid options={OPTIONS} value={value} onChange={pick} shape="circle" disabled={pending} label="預設頭像" />;
}
