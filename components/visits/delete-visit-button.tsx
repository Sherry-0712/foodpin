"use client";

import { Trash2 } from "lucide-react";
import { useState } from "react";

import { ActionForm } from "@/components/forms/action-form";
import { SubmitButton } from "@/components/forms/submit-button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { deleteVisit } from "@/lib/actions/visits";

export function DeleteVisitButton({
  workspaceId,
  restaurantId,
  visitId,
}: {
  workspaceId: string;
  restaurantId: string;
  visitId: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <AlertDialog open={open} onOpenChange={setOpen}>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" size="sm" className="h-8 px-2 text-muted-foreground hover:text-destructive sm:px-3" aria-label="刪除紀錄">
          <Trash2 />
          <span className="hidden sm:inline">刪除</span>
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>刪除這筆用餐紀錄？</AlertDialogTitle>
          <AlertDialogDescription>評分、心得與照片都會一併刪除，無法復原。</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>取消</AlertDialogCancel>
          <ActionForm action={deleteVisit} fields={{ workspaceId, restaurantId, visitId }} onSuccess={() => setOpen(false)}>
            <SubmitButton variant="destructive" className="w-full sm:w-auto" pendingText="刪除中…">
              刪除紀錄
            </SubmitButton>
          </ActionForm>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
