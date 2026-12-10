"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";

/**
 * 複製文字到剪貼簿。value 以 "/" 開頭時，會自動加上目前網站網址，
 * 例如 "/invite/ABC" → "https://foodpin.app/invite/ABC"。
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
    const text = value.startsWith("/") ? `${window.location.origin}${value}` : value;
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
