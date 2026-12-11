import { describe, expect, it } from "vitest";

import { isPlaceKind, statusLabel } from "@/lib/constants/restaurant";
import { formatCost } from "@/lib/format";
import { parseFilters } from "@/lib/restaurants/filters";
import { readRestaurantForm } from "@/lib/validation/restaurant";

function form(values: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) fd.set(k, v);
  return fd;
}

describe("景點種類", () => {
  it("網址參數 kind 只接受 restaurant／attraction", () => {
    expect(parseFilters({ kind: "attraction" }).kind).toBe("attraction");
    expect(parseFilters({ kind: "restaurant" }).kind).toBe("restaurant");
    expect(parseFilters({ kind: "hotel" }).kind).toBeUndefined();
    expect(parseFilters({}).kind).toBeUndefined();
  });

  it("isPlaceKind", () => {
    expect(isPlaceKind("attraction")).toBe(true);
    expect(isPlaceKind("x")).toBe(false);
    expect(isPlaceKind(undefined)).toBe(false);
  });

  it("狀態文字依種類切換，資料庫值相同", () => {
    expect(statusLabel("want_to_visit")).toBe("想吃");
    expect(statusLabel("want_to_visit", "attraction")).toBe("想去");
    expect(statusLabel("visited", "attraction")).toBe("去過");
    expect(statusLabel("rejected", "attraction")).toBe("不考慮");
  });

  it("景點 0 元顯示免費，餐廳照舊顯示金額", () => {
    expect(formatCost("attraction", 0, 0)).toBe("免費");
    expect(formatCost("attraction", 0, null)).toBe("免費");
    expect(formatCost("attraction", null, null)).toBeNull();
    expect(formatCost("attraction", 100, 300)).toBe("$100–300");
    expect(formatCost("restaurant", 0, 0)).toBe("$0");
  });

  it("表單：預設為餐廳，可讀取景點欄位", () => {
    const r = readRestaurantForm(form({ name: "拉麵店" }));
    expect(r.success && r.data.kind).toBe("restaurant");

    const a = readRestaurantForm(
      form({ name: " 象山步道 ", kind: "attraction", visitDuration: " 1–2 小時 ", openingHours: "全天開放", cuisineType: "步道" }),
    );
    expect(a.success).toBe(true);
    if (a.success) {
      expect(a.data).toMatchObject({ kind: "attraction", name: "象山步道", visitDuration: "1–2 小時", openingHours: "全天開放" });
    }
  });

  it("表單：不接受未定義的種類", () => {
    const r = readRestaurantForm(form({ name: "x", kind: "hotel" }));
    expect(r.success).toBe(false);
  });
});
