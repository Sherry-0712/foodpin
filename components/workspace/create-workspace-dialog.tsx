"use client";

import { Plus } from "lucide-react";
import { useActionState, useState } from "react";

import { FormField } from "@/components/auth/form-field";
import { FieldError, FormMessage } from "@/components/forms/form-message";
import { SubmitButton } from "@/components/forms/submit-button";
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
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CoverPresetPicker } from "@/components/presets/cover-preset-picker";
import { createWorkspace } from "@/lib/actions/workspace";

export function CreateWorkspaceDialog({
  defaultOpen = false,
  trigger,
}: {
  defaultOpen?: boolean;
  trigger?: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [state, action] = useActionState(createWorkspace, null);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <Plus />
            建立空間
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>建立收藏空間</DialogTitle>
          <DialogDescription>例如「大學朋友美食團」「情侶約會清單」。建立後可以邀請朋友加入。</DialogDescription>
        </DialogHeader>
        <form action={action} className="space-y-4">
          <FormMessage state={state} />
          <FormField id="name" label="空間名稱" maxLength={50} required autoFocus placeholder="我的美食收藏" errors={state?.fieldErrors?.name} />
          <div className="space-y-2">
            <Label htmlFor="description">描述（選填）</Label>
            <Textarea id="description" name="description" maxLength={500} rows={3} placeholder="這個空間要收藏什麼樣的餐廳和景點？" />
            <FieldError errors={state?.fieldErrors?.description} />
          </div>
          <div className="space-y-2">
            <Label>封面（之後可以在設定更換，也能上傳自己的照片）</Label>
            <CoverPresetPicker name="coverPreset" current="beach" />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              取消
            </Button>
            <SubmitButton pendingText="建立中…">建立</SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
