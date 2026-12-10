/** 與 Storage bucket 設定一致（20261210000300_storage.sql） */
export const STORAGE_BUCKETS = {
  media: "workspace-media",
  avatars: "avatars",
} as const;
export type StorageBucket = (typeof STORAGE_BUCKETS)[keyof typeof STORAGE_BUCKETS];

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
/** 使用者選擇的原始檔案上限（壓縮前） */
export const MAX_INPUT_BYTES = 20 * 1024 * 1024;
/** 壓縮後上限：與 bucket 的 file_size_limit 一致 */
export const MAX_UPLOAD_BYTES = { "workspace-media": 5 * 1024 * 1024, avatars: 2 * 1024 * 1024 } as const;

export const IMAGE_PRESETS = {
  cover: { maxSize: 1600, quality: 0.82 },
  photo: { maxSize: 1600, quality: 0.8 },
  avatar: { maxSize: 400, quality: 0.85 },
} as const;
export type ImagePreset = keyof typeof IMAGE_PRESETS;

/** 各種圖片的 Storage 路徑（第一層一定是 workspace_id 或 user_id，配合 Storage RLS） */
export const storagePaths = {
  restaurantCover: (workspaceId: string) => `${workspaceId}/restaurants/`,
  workspaceCover: (workspaceId: string) => `${workspaceId}/cover/`,
  visitPhoto: (workspaceId: string, userId: string) => `${workspaceId}/visits/${userId}/`,
  avatar: (userId: string) => `${userId}/`,
};

/** 確認路徑位於指定前綴、且只有一層檔名（防止指到其他空間的檔案） */
export function isPathUnder(path: string | null | undefined, prefix: string): boolean {
  if (!path) return false;
  if (!path.startsWith(prefix)) return false;
  const rest = path.slice(prefix.length);
  return /^[A-Za-z0-9_-]+\.(webp|jpe?g|png)$/.test(rest);
}
