"use client";

import { Ticket } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";

import { FormField } from "@/components/auth/form-field";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { routes } from "@/lib/routes";
import { extractInviteCode } from "@/lib/validation/workspace";

/** 輸入邀請碼或貼上邀請連結，導向邀請頁確認後加入 */
export function JoinWorkspaceDialog() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const value = new FormData(e.currentTarget).get("code");
    const code = typeof value === "string" ? extractInviteCode(value) : null;
    if (!code) {
      setError("請輸入朋友提供的邀請碼或邀請連結");
      return;
    }
    router.push(routes.invite(code));
  }

  return (
    <Dialog open={open} onOpenChange={(v) => { setOpen(v); setError(null); }}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Ticket />
          輸入邀請碼
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>加入朋友的空間</DialogTitle>
          <DialogDescription>輸入邀請碼，或直接貼上朋友傳來的邀請連結。</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <FormField
            id="code"
            label="邀請碼或連結"
            placeholder="例如 TASTYCREW2"
            autoComplete="off"
            autoCapitalize="characters"
            autoFocus
            errors={error ? [error] : undefined}
          />
          <DialogFooter>
            <Button type="submit">下一步</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
