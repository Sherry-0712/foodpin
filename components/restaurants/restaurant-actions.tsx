"use client";

import { Trash2 } from "lucide-react";
import { useActionState, useState } from "react";

import { ActionForm } from "@/components/forms/action-form";
import { FormMessage } from "@/components/forms/form-message";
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
import { NativeSelect } from "@/components/ui/native-select";
import { deleteRestaurant, setRestaurantStatus } from "@/lib/actions/restaurants";
import { RESTAURANT_STATUSES, statusLabel, type PlaceKind, type RestaurantStatus } from "@/lib/constants/restaurant";

export function StatusSelect({
  workspaceId,
  restaurantId,
  status,
  kind = "restaurant",
}: {
  workspaceId: string;
  restaurantId: string;
  status: RestaurantStatus;
  kind?: PlaceKind;
}) {
  const [value, setValue] = useState<RestaurantStatus>(status);
  const [prev, setPrev] = useState(status);
  if (prev !== status) {
    setPrev(status);
    setValue(status);
  }
  return (
    <ActionForm action={setRestaurantStatus} fields={{ workspaceId, restaurantId }} onError={() => setValue(status)}>
      <NativeSelect
        name="status"
        aria-label="收藏狀態"
        value={value}
        className="h-9 w-32"
        onChange={(e) => {
          setValue(e.currentTarget.value as RestaurantStatus);
          e.currentTarget.form?.requestSubmit();
        }}
      >
        {RESTAURANT_STATUSES.map((s) => (
          <option key={s} value={s}>{statusLabel(s, kind)}</option>
        ))}
      </NativeSelect>
    </ActionForm>
  );
}

export function DeleteRestaurantButton({
  workspaceId,
  restaurantId,
  name,
}: {
  workspaceId: string;
  restaurantId: string;
  name: string;
}) {
  const [state, action] = useActionState(deleteRestaurant, null);
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="ghost" className="text-muted-foreground hover:text-destructive">
          <Trash2 />
          刪除
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>刪除「{name}」？</AlertDialogTitle>
          <AlertDialogDescription>
            餐廳資料、所有成員的用餐紀錄與標籤都會一併刪除，無法復原。
          </AlertDialogDescription>
        </AlertDialogHeader>
        <form action={action} className="space-y-4">
          <input type="hidden" name="workspaceId" value={workspaceId} />
          <input type="hidden" name="restaurantId" value={restaurantId} />
          <FormMessage state={state} />
          <AlertDialogFooter>
            <AlertDialogCancel type="button">取消</AlertDialogCancel>
            <SubmitButton variant="destructive" pendingText="刪除中…">刪除餐廳</SubmitButton>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
