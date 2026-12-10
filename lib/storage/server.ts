import "server-only";

import type { StorageBucket } from "@/lib/images/constants";
import { createClient } from "@/lib/supabase/server";

/** signed URL 有效時間（秒）；頁面重新整理時會重新簽發 */
const SIGNED_URL_TTL = 60 * 60;

/**
 * 為私有 bucket 的檔案產生暫時網址。只有通過 Storage RLS 的檔案才會成功簽發，
 * 因此即使有人猜到路徑，沒有權限也拿不到圖片。
 */
export async function signPaths(
  bucket: StorageBucket,
  paths: (string | null | undefined)[],
): Promise<Map<string, string>> {
  const unique = [...new Set(paths.filter((p): p is string => Boolean(p)))];
  const out = new Map<string, string>();
  if (unique.length === 0) return out;

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from(bucket).createSignedUrls(unique, SIGNED_URL_TTL);
  if (error || !data) return out;
  for (const item of data) {
    if (item.path && item.signedUrl && !item.error) out.set(item.path, item.signedUrl);
  }
  return out;
}

export async function signPath(bucket: StorageBucket, path: string | null | undefined): Promise<string | null> {
  if (!path) return null;
  return (await signPaths(bucket, [path])).get(path) ?? null;
}

/** 刪除檔案；失敗（例如沒有權限刪除他人上傳的檔案）時只記錄，不影響主要操作 */
export async function removePaths(bucket: StorageBucket, paths: (string | null | undefined)[]): Promise<void> {
  const list = paths.filter((p): p is string => Boolean(p));
  if (list.length === 0) return;
  const supabase = await createClient();
  const { error } = await supabase.storage.from(bucket).remove(list);
  if (error) console.warn(`[storage] 無法刪除 ${list.length} 個檔案：${error.message}`);
}
