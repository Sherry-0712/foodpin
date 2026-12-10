"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/**
 * 網站的正式網址：優先使用 NEXT_PUBLIC_SITE_URL。
 * 這樣即使從 Vercel 的單次部署網址（會被 Deployment Protection 擋住）打開網站，
 * 複製出去的邀請連結仍然是朋友能直接開啟的正式網址。
 */
function publicOrigin(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  return configured || window.location.origin;
}

/**
 * 複製文字到剪貼簿。value 以 "/" 開頭時，會自動加上網站正式網址，
 * 例如 "/invite/ABC" → "https://foodpin-five.vercel.app/invite/ABC"。
 */
export function CopyButton({
  value,
  label = "複製",
  successMessage = "已複製",
  ...props
}: Omit<React.ComponentProps<typeof Button>, "value" | "onClick"> & {
  value: string;
  label?: string;
  successMessage?: string;
}) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    const text = value.startsWith("/") ? `${publicOrigin()}${value}` : value;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      toast.success(successMessage);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("無法自動複製，請手動選取複製");
    }
  }

  return (
    <Button type="button" variant="outline" size="sm" onClick={copy} {...props}>
      {copied ? <Check /> : <Copy />}
      {label}
    </Button>
  );
}
