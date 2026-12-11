"use client";

import { NotebookPen, Pencil } from "lucide-react";
import { useActionState, useState } from "react";
import { toast } from "sonner";

import { FieldError, FormMessage } from "@/components/forms/form-message";
import { MultiImageUploadField } from "@/components/forms/multi-image-upload-field";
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { ActionState } from "@/lib/actions/types";
import { createVisit, updateVisit } from "@/lib/actions/visits";
import { PLACE_KIND_META, type PlaceKind } from "@/lib/constants/restaurant";
import type { Visit } from "@/lib/data/visits";
import { STORAGE_BUCKETS, storagePaths } from "@/lib/images/constants";
import { MAX_VISIT_PHOTOS, todayInTaipei } from "@/lib/validation/visit";

import { RatingInput } from "./rating-input";

/** 新增或編輯自己的用餐紀錄 */
export function VisitDialog({
  workspaceId,
  restaurantId,
  restaurantName,
  userId,
  visit,
  trigger,
  kind = "restaurant",
}: {
  workspaceId: string;
  restaurantId: string;
  restaurantName: string;
  userId: string;
  /** 有值時為編輯模式 */
  visit?: Visit;
  trigger?: React.ReactNode;
  kind?: PlaceKind;
}) {
  const { visitVerb, visitNoun } = PLACE_KIND_META[kind];
  const isEdit = Boolean(visit);
  const [open, setOpen] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [busy, setBusy] = useState(false);
  // 成功後關閉對話框並重設表單（在 action 回呼中處理，而不是 effect）
  const [state, action] = useActionState<ActionState, FormData>(async (prev, formData) => {
    const result = await (isEdit ? updateVisit : createVisit)(prev, formData);
    if (result?.ok) {
      toast.success(result.message);
      setOpen(false);
      setFormKey((k) => k + 1);
    }
    return result;
  }, null);

  const today = todayInTaipei();

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger ?? (
          <Button>
            <NotebookPen />
            我{visitVerb}過了，寫紀錄
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? `編輯${visitNoun}紀錄` : `新增${visitNoun}紀錄`}</DialogTitle>
          <DialogDescription>
            {restaurantName}・紀錄只有你能修改，同空間的成員都看得到
          </DialogDescription>
        </DialogHeader>
        <form key={formKey} action={action} className="space-y-5">
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="restaurantId" value={restaurantId} />
          {visit ? <input type="hidden" name="visitId" value={visit.id} /> : null}
          <FormMessage state={state?.ok ? null : state} />

          <div className="space-y-2">
            <Label htmlFor="visitDate">{visitNoun}日期</Label>
            <Input
              id="visitDate"
              name="visitDate"
              type="date"
              required
              max={today}
              min="2000-01-01"
              defaultValue={visit?.visitDate ?? today}
              className="w-44"
            />
            <FieldError errors={state?.fieldErrors?.visitDate} />
          </div>

          <div className="space-y-2">
            <Label>評分</Label>
            <RatingInput name="rating" defaultValue={visit?.rating} />
            <FieldError errors={state?.fieldErrors?.rating} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="review">心得</Label>
            <Textarea
              id="review"
              name="review"
              rows={4}
              maxLength={2000}
              defaultValue={visit?.review ?? ""}
              placeholder="點了什麼？推薦什麼？下次想試什麼？"
            />
            <FieldError errors={state?.fieldErrors?.review} />
          </div>

          <div className="space-y-2">
            <Label>照片</Label>
            <MultiImageUploadField
              name="photos"
              bucket={STORAGE_BUCKETS.media}
              prefix={storagePaths.visitPhoto(workspaceId, userId)}
              initial={visit?.photos}
              max={MAX_VISIT_PHOTOS}
              onBusyChange={setBusy}
            />
            <FieldError errors={state?.fieldErrors?.photos} />
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              取消
            </Button>
            <SubmitButton disabled={busy} pendingText="儲存中…">
              {busy ? "照片上傳中…" : isEdit ? "儲存變更" : "新增紀錄"}
            </SubmitButton>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function EditVisitButton(props: Omit<React.ComponentProps<typeof VisitDialog>, "trigger">) {
  return (
    <VisitDialog
      {...props}
      trigger={
        <Button variant="ghost" size="sm" className="h-8 px-2 sm:px-3" aria-label="編輯紀錄">
          <Pencil />
          <span className="hidden sm:inline">編輯</span>
        </Button>
      }
    />
  );
}
