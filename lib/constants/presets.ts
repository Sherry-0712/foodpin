/**
 * 預設頭像與預設空間封面（圖片在 public/images）。
 * 這裡的 id 必須與資料庫 check constraint（migration 0700）一致。
 */

export const AVATAR_PRESETS = [
  { id: "cat", label: "橘貓與章魚燒" },
  { id: "shiba", label: "柴犬與雞腿" },
  { id: "rabbit", label: "白兔與草莓" },
  { id: "bear", label: "棕熊與珍奶" },
  { id: "mascot", label: "揪點小圖釘" },
  { id: "panda", label: "熊貓與小籠包" },
  { id: "penguin", label: "企鵝與相機" },
  { id: "hamster", label: "倉鼠與飯糰" },
  { id: "fox", label: "狐狸與背包" },
] as const;
export type AvatarPreset = (typeof AVATAR_PRESETS)[number]["id"];

export const COVER_PRESETS = [
  { id: "beach", label: "海邊散步" },
  { id: "night-market", label: "逛夜市" },
  { id: "picnic", label: "草地野餐" },
  { id: "old-street", label: "老街散步" },
  { id: "night-view", label: "山上看夜景" },
  { id: "cafe", label: "咖啡廳約會" },
] as const;
export type CoverPreset = (typeof COVER_PRESETS)[number]["id"];

export function isAvatarPreset(v: unknown): v is AvatarPreset {
  return typeof v === "string" && AVATAR_PRESETS.some((p) => p.id === v);
}
export function isCoverPreset(v: unknown): v is CoverPreset {
  return typeof v === "string" && COVER_PRESETS.some((p) => p.id === v);
}

export const avatarPresetSrc = (id: AvatarPreset) => `/images/avatars/${id}.webp`;
export const coverPresetSrc = (id: CoverPreset) => `/images/covers/${id}.webp`;

/** 由 id 算出固定的索引：同一個人／空間每次都拿到同一張 */
function stableIndex(seed: string, size: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return Math.abs(h) % size;
}

export function defaultAvatarPreset(userId: string): AvatarPreset {
  return AVATAR_PRESETS[stableIndex(userId, AVATAR_PRESETS.length)].id;
}
export function defaultCoverPreset(workspaceId: string): CoverPreset {
  return COVER_PRESETS[stableIndex(workspaceId, COVER_PRESETS.length)].id;
}

/** 顯示用頭像：上傳的照片 → 選的預設頭像 → 依 id 自動分配 */
export function resolveAvatarSrc(uploadedUrl: string | null | undefined, preset: string | null | undefined, userId: string): string {
  if (uploadedUrl) return uploadedUrl;
  return avatarPresetSrc(isAvatarPreset(preset) ? preset : defaultAvatarPreset(userId));
}

/** 顯示用空間封面：上傳的封面 → 選的預設封面 → 依 id 自動分配 */
export function resolveCoverSrc(uploadedUrl: string | null | undefined, preset: string | null | undefined, workspaceId: string): string {
  if (uploadedUrl) return uploadedUrl;
  return coverPresetSrc(isCoverPreset(preset) ? preset : defaultCoverPreset(workspaceId));
}
