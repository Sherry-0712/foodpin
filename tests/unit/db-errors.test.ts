import { describe, expect, it } from "vitest";

import { getDbErrorMessage, isDuplicateSourceError } from "@/lib/database/errors";

describe("getDbErrorMessage", () => {
  it("辨識自訂例外", () => {
    expect(getDbErrorMessage({ code: "P0001", message: "last_owner_required" })).toContain("擁有者");
  });
  it("辨識 constraint 名稱", () => {
    expect(
      getDbErrorMessage({
        code: "23514",
        message: 'new row for relation "restaurant_visits" violates check constraint "restaurant_visits_rating_range"',
      }),
    ).toContain("0.5");
  });
  it("權限錯誤", () => {
    expect(getDbErrorMessage({ code: "42501", message: "permission denied" })).toBe("你沒有權限執行這個動作");
  });
  it("重複收藏同一支影片", () => {
    const err = {
      code: "23505",
      message: 'duplicate key value violates unique constraint "restaurants_workspace_source_unique"',
    };
    expect(isDuplicateSourceError(err)).toBe(true);
    expect(getDbErrorMessage(err)).toContain("已經收藏");
  });
});
