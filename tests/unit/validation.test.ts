import { describe, expect, it } from "vitest";

import { resetPasswordSchema, signUpSchema } from "@/lib/validation/auth";
import { invitationSchema, workspaceSchema } from "@/lib/validation/workspace";

describe("signUpSchema", () => {
  it("Email 轉小寫、名稱去空白", () => {
    const r = signUpSchema.parse({ displayName: "  Sherry ", email: " Sherry@Example.COM ", password: "12345678" });
    expect(r).toEqual({ displayName: "Sherry", email: "sherry@example.com", password: "12345678" });
  });
  it("密碼太短", () => {
    const r = signUpSchema.safeParse({ displayName: "a", email: "a@b.co", password: "123" });
    expect(r.success).toBe(false);
  });
  it("Email 格式錯誤", () => {
    expect(signUpSchema.safeParse({ displayName: "a", email: "not-email", password: "12345678" }).success).toBe(false);
  });
});

describe("resetPasswordSchema", () => {
  it("兩次密碼不一致", () => {
    const r = resetPasswordSchema.safeParse({ password: "12345678", confirmPassword: "87654321" });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(["confirmPassword"]);
  });
});

describe("workspaceSchema", () => {
  it("空白描述轉為 null", () => {
    expect(workspaceSchema.parse({ name: " 美食團 ", description: "  " })).toEqual({ name: "美食團", description: null });
  });
  it("名稱不能空白", () => {
    expect(workspaceSchema.safeParse({ name: "   ", description: "" }).success).toBe(false);
  });
});

describe("invitationSchema", () => {
  it("不限次數轉為 null", () => {
    expect(invitationSchema.parse({ expiresInDays: "7", maxUses: "unlimited" })).toEqual({ expiresInDays: 7, maxUses: null });
  });
  it("只接受預設的期限選項", () => {
    expect(invitationSchema.safeParse({ expiresInDays: "90", maxUses: "5" }).success).toBe(false);
    expect(invitationSchema.safeParse({ expiresInDays: "7", maxUses: "999" }).success).toBe(false);
  });
});

import { isPathUnder } from "@/lib/images/constants";

describe("isPathUnder", () => {
  const prefix = "aaaaaaaa-0000-4000-8000-00000000000a/restaurants/";
  it("允許前綴下的單一檔案", () => {
    expect(isPathUnder(`${prefix}0b1c2d3e-aaaa-4bbb-8ccc-123456789abc.webp`, prefix)).toBe(true);
  });
  it.each([
    "bbbbbbbb-0000-4000-8000-00000000000b/restaurants/x.webp",
    `${"aaaaaaaa-0000-4000-8000-00000000000a/restaurants/"}../../other/x.webp`,
    `${"aaaaaaaa-0000-4000-8000-00000000000a/restaurants/"}sub/x.webp`,
    `${"aaaaaaaa-0000-4000-8000-00000000000a/restaurants/"}x.svg`,
  ])("拒絕 %s", (p) => {
    expect(isPathUnder(p, prefix)).toBe(false);
  });
});
