"use client";

/** 從剪貼簿或拖放事件取出圖片檔（忽略文字等其他內容） */
export function imageFilesFrom(data: DataTransfer | null | undefined): File[] {
  if (!data) return [];
  const files = Array.from(data.files ?? []);
  // 部分瀏覽器的截圖只放在 items，不在 files
  if (files.length === 0 && data.items) {
    for (const item of Array.from(data.items)) {
      if (item.kind === "file") {
        const f = item.getAsFile();
        if (f) files.push(f);
      }
    }
  }
  return files.filter((f) => f.type.startsWith("image/") || /\.(hei[cf]|jpe?g|png|webp)$/i.test(f.name));
}

/**
 * 判斷這個上傳欄位目前是否該接收「貼上」：
 *  - 欄位必須看得到（多步驟表單中隱藏的步驟不接收）
 *  - 有對話框開著時，只有對話框裡的欄位接收
 */
export function shouldHandlePaste(el: HTMLElement | null): boolean {
  if (!el || el.offsetParent === null) return false;
  const openDialog = document.querySelector('[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]');
  if (openDialog && !openDialog.contains(el)) return false;
  return true;
}

/** 提示文字同時列出兩種按鍵，避免伺服器與瀏覽器顯示不同造成 hydration 錯誤 */
export const PASTE_HINT_KEY = "Ctrl+V／⌘V";
