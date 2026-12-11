"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";

import { setWorkspaceCoverPreset } from "@/lib/actions/images";
import { COVER_PRESETS, coverPresetSrc } from "@/lib/constants/presets";

import { PresetGrid } from "./preset-grid";

const OPTIONS = COVER_PRESETS.map((p) => ({ ...p, src: coverPresetSrc(p.id) }));

/**
 * 空間封面選擇。
 * - 給 workspaceId：點一下就儲存（設定頁）
 * - 給 name：只寫進隱藏欄位，跟著表單一起送出（建立空間）
 */
export function CoverPresetPicker({
  workspaceId,
  name,
  current,
  hasUploaded = false,
}: {
  workspaceId?: string;
  name?: string;
  current: string | null;
  hasUploaded?: boolean;
}) {
  const [value, setValue] = useState<string | null>(hasUploaded ? null : current);
  const [pending, start] = useTransition();

  function pick(id: string) {
    if (id === value) return;
    if (!workspaceId) {
      setValue(id);
      return;
    }
    if (hasUploaded && !confirm("改用預設封面後，已上傳的封面會被移除。確定要更換嗎？")) return;
    const previous = value;
    setValue(id);
    start(async () => {
      const r = await setWorkspaceCoverPreset(workspaceId, id);
      if (!r.ok) {
        setValue(previous);
        toast.error(r.message);
        return;
      }
      toast.success("封面已更新");
    });
  }

  return (
    <>
      {name ? <input type="hidden" name={name} value={value ?? ""} /> : null}
      <PresetGrid options={OPTIONS} value={value} onChange={pick} shape="wide" disabled={pending} label="預設封面" />
    </>
  );
}
