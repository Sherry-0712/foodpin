import { CircleAlert, CircleCheck } from "lucide-react";

import type { ActionState } from "@/lib/actions/types";
import { cn } from "@/lib/utils";

/** 顯示 Server Action 回傳的整體訊息 */
export function FormMessage({ state, className }: { state: ActionState; className?: string }) {
  if (!state?.message) return null;
  const Icon = state.ok ? CircleCheck : CircleAlert;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn(
        "flex items-start gap-2 rounded-md px-3 py-2 text-sm",
        state.ok ? "bg-status-visited/12 text-[#3f6b5f]" : "bg-destructive/10 text-destructive",
        className,
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" />
      <span>{state.message}</span>
    </p>
  );
}

/** 顯示單一欄位的錯誤 */
export function FieldError({ errors }: { errors?: string[] }) {
  if (!errors?.length) return null;
  return <p className="text-xs text-destructive">{errors[0]}</p>;
}
