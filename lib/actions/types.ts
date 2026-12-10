/** Server Action 統一的回傳格式（配合 React useActionState） */
export type ActionState = {
  ok: boolean;
  message?: string;
  fieldErrors?: Record<string, string[] | undefined>;
  /** 每次回傳都不同，讓前端可以判斷「這是一次新的結果」（例如重新顯示 toast） */
  at?: number;
} | null;

export function actionOk(message?: string): NonNullable<ActionState> {
  return { ok: true, message, at: Date.now() };
}

export function actionError(
  message: string,
  fieldErrors?: Record<string, string[] | undefined>,
): NonNullable<ActionState> {
  return { ok: false, message, fieldErrors, at: Date.now() };
}
