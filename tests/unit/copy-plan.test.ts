import { describe, expect, it } from "vitest";

import { planCopies, type CopySource } from "@/lib/restaurants/copy-plan";

const src = (over: Partial<CopySource>): CopySource => ({
  id: "s1",
  name: "巷口牛肉麵",
  district: "大安區",
  sourcePlatform: null,
  sourceKey: null,
  tagNames: [],
  ...over,
});

describe("planCopies", () => {
  it("沒有重複時複製，標籤依名稱對應（不分大小寫）", () => {
    const [d] = planCopies([src({ tagNames: ["約會", "Late Night", "不存在的標籤"] })], [], [
      { id: "t1", name: "約會" },
      { id: "t2", name: "late night" },
    ]);
    expect(d).toEqual({ action: "copy", source: expect.objectContaining({ id: "s1" }), tagIds: ["t1", "t2"] });
  });

  it("同一支影片略過", () => {
    const [d] = planCopies(
      [src({ name: "別的名字", sourcePlatform: "youtube", sourceKey: "AbC" })],
      [{ id: "e1", name: "某店", district: null, sourcePlatform: "youtube", sourceKey: "AbC" }],
      [],
    );
    expect(d).toMatchObject({ action: "skip", existingId: "e1", reason: "source" });
  });

  it("同名同區略過；同名不同區照樣複製", () => {
    const existing = [{ id: "e1", name: " 巷口牛肉麵 ", district: "大安區", sourcePlatform: null, sourceKey: null }];
    expect(planCopies([src({})], existing, [])[0]).toMatchObject({ action: "skip", reason: "name" });
    expect(planCopies([src({ district: "中山區" })], existing, [])[0]).toMatchObject({ action: "copy" });
    expect(planCopies([src({ district: null })], existing, [])[0]).toMatchObject({ action: "skip" });
  });

  it("同一批選到兩間重複的，只複製第一間", () => {
    const ds = planCopies([src({ id: "a" }), src({ id: "b" })], [], []);
    expect(ds.map((d) => d.action)).toEqual(["copy", "skip"]);
  });
});
