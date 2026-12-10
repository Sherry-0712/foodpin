import { describe, expect, it } from "vitest";

import { formatDate, formatTimeLeft } from "@/lib/format";
import { extractInviteCode } from "@/lib/validation/workspace";

describe("formatTimeLeft", () => {
  const now = new Date("2026-12-10T00:00:00Z");
  it.each([
    ["2026-12-09T00:00:00Z", "已過期"],
    ["2026-12-10T00:30:00Z", "不到 1 小時"],
    ["2026-12-10T05:00:00Z", "還有 5 小時"],
    ["2026-12-13T01:00:00Z", "還有 3 天"],
  ])("%s → %s", (value, expected) => {
    expect(formatTimeLeft(value, now)).toBe(expected);
  });
});

describe("formatDate", () => {
  it("使用台北時區", () => {
    expect(formatDate("2026-12-09T17:00:00Z")).toBe("2026/12/10");
  });
});

describe("extractInviteCode", () => {
  it.each([
    ["TASTYCREW2", "TASTYCREW2"],
    ["  tastycrew2 ", "TASTYCREW2"],
    ["https://foodpin.vercel.app/invite/TASTYCREW2", "TASTYCREW2"],
    ["朋友傳來：https://foodpin.vercel.app/invite/abcdefgh23 快加入", "ABCDEFGH23"],
  ])("%s → %s", (input, expected) => {
    expect(extractInviteCode(input)).toBe(expected);
  });
  it.each(["", "abc", "https://evil.com/xxx", "HELLO-WORLD"])("無效：%s", (input) => {
    expect(extractInviteCode(input)).toBeNull();
  });
});

import { formatBudget } from "@/lib/format";

describe("formatBudget", () => {
  it.each([
    [200, 350, "$200–350"],
    [200, null, "$200 起"],
    [null, 1200, "$1,200 以內"],
    [300, 300, "$300"],
    [null, null, null],
  ])("%s–%s → %s", (min, max, expected) => {
    expect(formatBudget(min, max)).toBe(expected);
  });
});
