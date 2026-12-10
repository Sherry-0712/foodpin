"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";

import type { ActionState } from "@/lib/actions/types";

type Action = (prev: ActionState, formData: FormData) => Promise<ActionState>;

/**
 * 小型操作表單（停用、刪除、變更角色…）：
 * 送出後以 toast 顯示成功或錯誤訊息。
 */
export function ActionForm({
  action,
  fields,
  children,
  className,
  onSuccess,
  onError,
}: {
  action: Action;
  fields: Record<string, string>;
  children: React.ReactNode;
  className?: string;
  onSuccess?: () => void;
  onError?: () => void;
}) {
  const [state, formAction] = useActionState(action, null);
  const lastAt = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!state?.at || state.at === lastAt.current) return;
    lastAt.current = state.at;
    if (state.ok) {
      if (state.message) toast.success(state.message);
      onSuccess?.();
    } else {
      if (state.message) toast.error(state.message);
      onError?.();
    }
  }, [state, onSuccess, onError]);

  return (
    <form action={formAction} className={className}>
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      {children}
    </form>
  );
}
