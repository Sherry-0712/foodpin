import { TriangleAlert } from "lucide-react";

/** 尚未設定 Supabase 時，登入相關表單改顯示這個提示 */
export function SetupRequired() {
  return (
    <div className="flex gap-2 rounded-md bg-status-want/10 px-3 py-3 text-sm text-[#7a5822]">
      <TriangleAlert className="mt-0.5 size-4 shrink-0" />
      <p>尚未設定 Supabase 環境變數，暫時無法登入或註冊。</p>
    </div>
  );
}
