import { describe, expect, it } from "vitest";

import {
  activeFilterCount,
  filtersToSearchParams,
  parseFilters,
  parseView,
  toIlikePattern,
} from "@/lib/restaurants/filters";

describe("parseFilters", () => {
  it("解析並驗證網址參數", () => {
    const f = parseFilters({
      q: "  拉麵 ",
      city: "臺北市",
      status: "visited",
      budget: "500",
      tag: "f0000000-0000-4000-8000-000000000001",
      sort: "name",
    });
    expect(f).toMatchObject({ q: "拉麵", city: "台北市", status: "visited", budget: "500", sort: "name" });
    expect(f.tag).toBe("f0000000-0000-4000-8000-000000000001");
  });

  it("忽略不合法的值", () => {
    const f = parseFilters({ status: "hacked", sort: "drop table", tag: "not-uuid", budget: "999" });
    expect(f).toEqual({ q: undefined, city: undefined, district: undefined, cuisine: undefined, mrt: undefined, budget: undefined, status: undefined, visited: undefined, tag: undefined, creator: undefined, sort: "newest" });
  });

  it("陣列參數取第一個", () => {
    expect(parseFilters({ city: ["高雄市", "台南市"] }).city).toBe("高雄市");
  });
});

describe("filtersToSearchParams", () => {
  it("省略預設排序與空值", () => {
    const sp = filtersToSearchParams({ city: "台北市", sort: "newest", q: "" }, { view: "list" });
    expect(sp.toString()).toBe(new URLSearchParams({ city: "台北市", view: "list" }).toString());
  });
});

describe("activeFilterCount", () => {
  it("不計算搜尋字與排序", () => {
    expect(activeFilterCount(parseFilters({ q: "a", sort: "name", city: "台北市", visited: "no" }))).toBe(2);
  });
});

describe("parseView", () => {
  it("預設卡片檢視", () => {
    expect(parseView({})).toBe("grid");
    expect(parseView({ view: "list" })).toBe("list");
  });
});

describe("toIlikePattern", () => {
  it("移除會影響 PostgREST 語法的字元", () => {
    expect(toIlikePattern("a,b),name.eq.x")).toBe("*a b name.eq.x*");
    expect(toIlikePattern("100%")).toBe("*100*");
    expect(toIlikePattern(" ,() ")).toBeNull();
  });
});
