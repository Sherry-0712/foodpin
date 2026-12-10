"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { toast } from "sonner";

import type { ImagePreset, StorageBucket } from "@/lib/images/constants";

import { ImageUploadField } from "./image-upload-field";

/** 上傳後立即儲存（空間封面、頭像），不需要另外按「儲存」 */
export function InstantImageField({
  bucket,
  prefix,
  preset,
  initialPath,
  initialUrl,
  label,
  aspectClassName,
  disabled,
  compact,
  save,
}: {
  bucket: StorageBucket;
  prefix: string;
  preset: ImagePreset;
  initialPath: string | null;
  initialUrl: string | null;
  label: string;
  aspectClassName?: string;
  disabled?: boolean;
  compact?: boolean;
  save: (path: string | null) => Promise<{ ok: true } | { ok: false; message: string }>;
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  return (
    <ImageUploadField
      name="_image"
      bucket={bucket}
      prefix={prefix}
      preset={preset}
      initialPath={initialPath}
      initialUrl={initialUrl}
      label={label}
      aspectClassName={aspectClassName}
      disabled={disabled}
      compact={compact}
      onChange={(path) =>
        startTransition(async () => {
          const result = await save(path);
          if (result.ok) {
            toast.success(path ? `已更新${label}` : `已移除${label}`);
            router.refresh();
          } else toast.error(result.message);
        })
      }
    />
  );
}
