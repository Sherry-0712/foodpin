import { TriangleAlert } from "lucide-react";

/** 尚未設定 Supabase 環境變數時顯示的提示列 */
export function SetupNotice() {
  return (
    <div className="flex items-start gap-2 border-b border-status-want/30 bg-status-want/10 px-4 py-2 text-xs text-[#7a5822]">
      <TriangleAlert className="mt-0.5 size-3.5 shrink-0" />
      <p>
        預覽模式：尚未設定 Supabase 環境變數，畫面不會讀寫任何資料。請參考 README
        建立 <code className="font-mono">.env.local</code>。
      </p>
    </div>
  );
}
