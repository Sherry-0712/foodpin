import { describe, expect, it } from "vitest";

import { photoPathsOf, photosBelongTo, readVisitForm, todayInTaipei } from "@/lib/validation/visit";

function form(values: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) for (const item of Array.isArray(v) ? v : [v]) fd.append(k, item);
  return fd;
}

describe("readVisitForm", () => {
  it("有效的紀錄", () => {
    const r = readVisitForm(form({ visitDate: "2026-12-01", rating: "4.5", review: " 好吃 ", photos: ["a", ""] }));
    expect(r.data).toEqual({ visitDate: "2026-12-01", rating: 4.5, review: "好吃", photos: ["a"] });
  });
  it("評分可以不填", () => {
    expect(readVisitForm(form({ visitDate: "2026-12-01", rating: "", review: "" })).data?.rating).toBeNull();
  });
  it.each([
    [{ visitDate: "2026-12-01", rating: "5.5" }, "rating"],
    [{ visitDate: "2026-12-01", rating: "3.3" }, "rating"],
    [{ visitDate: "", rating: "" }, "visitDate"],
    [{ visitDate: "2999-01-01", rating: "" }, "visitDate"],
    [{ visitDate: "1999-12-31", rating: "" }, "visitDate"],
  ])("錯誤 %o", (values, field) => {
    const r = readVisitForm(form({ review: "", ...values }));
    expect(r.error?.issues.some((i) => i.path[0] === field)).toBe(true);
  });
  it("最多 10 張照片", () => {
    const r = readVisitForm(form({ visitDate: "2026-12-01", rating: "", review: "", photos: Array.from({ length: 11 }, (_, i) => `p${i}`) }));
    expect(r.success).toBe(false);
  });
});

describe("todayInTaipei", () => {
  it("使用台北時區", () => {
    expect(todayInTaipei(new Date("2026-12-09T17:30:00Z"))).toBe("2026-12-10");
  });
});

describe("photosBelongTo / photoPathsOf", () => {
  const prefix = "aaaaaaaa-0000-4000-8000-00000000000a/visits/33333333-3333-4333-8333-333333333333/";
  it("只接受自己資料夾的照片", () => {
    expect(photosBelongTo([`${prefix}x1.webp`, `${prefix}y-2.jpg`], prefix)).toBe(true);
    expect(photosBelongTo([`${prefix}x1.webp`, "aaaaaaaa-0000-4000-8000-00000000000a/visits/other/x.webp"], prefix)).toBe(false);
  });
  it("容忍不正確的 jsonb", () => {
    expect(photoPathsOf(null)).toEqual([]);
    expect(photoPathsOf(["a", 1, "b"])).toEqual(["a", "b"]);
  });
});

import { summarizeRatings } from "@/lib/visits/summary";

describe("summarizeRatings", () => {
  it("只計算有評分的紀錄", () => {
    expect(summarizeRatings([{ rating: 4.5 }, { rating: null }, { rating: 3.5 }, { rating: 4 }])).toEqual({
      average: 4,
      ratedCount: 3,
      visitCount: 4,
    });
  });
  it("四捨五入到小數一位", () => {
    expect(summarizeRatings([{ rating: 4.5 }, { rating: 4 }, { rating: 4 }]).average).toBe(4.2);
  });
  it("沒有評分", () => {
    expect(summarizeRatings([{ rating: null }]).average).toBeNull();
  });
});
