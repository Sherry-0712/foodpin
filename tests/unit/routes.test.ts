import { describe, expect, it } from "vitest";

import { isProtectedPath, safeRedirectPath } from "@/lib/routes";

describe("safeRedirectPath（防止 open redirect）", () => {
  it.each([
    ["/w/abc/map", "/w/abc/map"],
    ["/workspaces?x=1#y", "/workspaces?x=1#y"],
  ])("允許站內路徑 %s", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });

  it.each([
    "https://evil.com",
    "//evil.com",
    "/\\evil.com",
    "javascript:alert(1)",
    "evil.com/path",
    "",
    null,
  ])("拒絕 %s", (input) => {
    expect(safeRedirectPath(input)).toBe("/workspaces");
  });
});

describe("isProtectedPath", () => {
  it.each(["/workspaces", "/w/123", "/w/123/map", "/account"])("%s 需要登入", (p) => {
    expect(isProtectedPath(p)).toBe(true);
  });
  it.each(["/", "/login", "/signup", "/invite/abc", "/auth/callback", "/wiki"])(
    "%s 不需要登入",
    (p) => {
      expect(isProtectedPath(p)).toBe(false);
    },
  );
});

import { workspaceIdFromPath } from "@/lib/workspace/last-workspace";

describe("workspaceIdFromPath", () => {
  it("取出空間 ID", () => {
    expect(workspaceIdFromPath("/w/AAAAAAAA-0000-4000-8000-00000000000A/map")).toBe(
      "aaaaaaaa-0000-4000-8000-00000000000a",
    );
    expect(workspaceIdFromPath("/w/aaaaaaaa-0000-4000-8000-00000000000a")).toBe(
      "aaaaaaaa-0000-4000-8000-00000000000a",
    );
  });
  it("不是空間頁面回傳 null", () => {
    expect(workspaceIdFromPath("/w/preview")).toBeNull();
    expect(workspaceIdFromPath("/workspaces")).toBeNull();
  });
});
