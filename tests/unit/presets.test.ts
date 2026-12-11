import { describe, expect, it } from "vitest";

import {
  AVATAR_PRESETS,
  COVER_PRESETS,
  defaultAvatarPreset,
  defaultCoverPreset,
  isAvatarPreset,
  isCoverPreset,
  resolveAvatarSrc,
  resolveCoverSrc,
} from "@/lib/constants/presets";

describe("預設頭像與封面", () => {
  it("上傳的照片優先，其次是選的預設，最後依 id 自動分配", () => {
    expect(resolveAvatarSrc("https://x/y.webp", "cat", "u1")).toBe("https://x/y.webp");
    expect(resolveAvatarSrc(null, "cat", "u1")).toBe("/images/avatars/cat.webp");
    expect(resolveAvatarSrc(null, "dragon", "u1")).toBe(`/images/avatars/${defaultAvatarPreset("u1")}.webp`);
    expect(resolveCoverSrc(undefined, "picnic", "w1")).toBe("/images/covers/picnic.webp");
    expect(resolveCoverSrc(null, null, "w1")).toBe(`/images/covers/${defaultCoverPreset("w1")}.webp`);
  });

  it("自動分配是固定的，且一定在清單內", () => {
    const ids = ["11111111-1111-4111-8111-111111111111", "abc", "", "zzzzzz"];
    for (const id of ids) {
      expect(defaultAvatarPreset(id)).toBe(defaultAvatarPreset(id));
      expect(isAvatarPreset(defaultAvatarPreset(id))).toBe(true);
      expect(isCoverPreset(defaultCoverPreset(id))).toBe(true);
    }
  });

  it("id 清單與資料庫限制一致", () => {
    expect(AVATAR_PRESETS.map((p) => p.id)).toEqual(["cat", "shiba", "rabbit", "bear", "mascot", "panda", "penguin", "hamster", "fox"]);
    expect(COVER_PRESETS.map((p) => p.id)).toEqual(["beach", "night-market", "picnic", "old-street", "night-view", "cafe"]);
  });
});
