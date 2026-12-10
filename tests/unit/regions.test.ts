import { describe, expect, it } from "vitest";

import { getRegionGroup, normalizeCity } from "@/lib/constants/regions";

describe("regions", () => {
  it("統一臺／台", () => {
    expect(normalizeCity(" 臺北市 ")).toBe("台北市");
    expect(normalizeCity("")).toBeNull();
  });
  it("主要城市各自成組，其他歸到其他縣市", () => {
    expect(getRegionGroup("臺中市")).toBe("台中市");
    expect(getRegionGroup("花蓮縣")).toBe("其他縣市");
    expect(getRegionGroup(null)).toBeNull();
  });
});
