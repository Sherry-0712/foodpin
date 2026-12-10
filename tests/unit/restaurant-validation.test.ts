import { describe, expect, it } from "vitest";

import { extractCoordsFromGoogleMapsUrl, readRestaurantForm } from "@/lib/validation/restaurant";

function form(values: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(values)) {
    for (const item of Array.isArray(v) ? v : [v]) fd.append(k, item);
  }
  return fd;
}

describe("readRestaurantForm", () => {
  it("只填名稱即可", () => {
    const r = readRestaurantForm(form({ name: " 巷口牛肉麵 " }));
    expect(r.success).toBe(true);
    expect(r.data).toMatchObject({ name: "巷口牛肉麵", sourceUrl: null, city: null, status: "want_to_visit", tagIds: [] });
  });

  it("接受 YouTube Shorts", () => {
    const r = readRestaurantForm(form({ name: "A", sourceUrl: "https://youtube.com/shorts/AbCdEf12345?si=x" }));
    expect(r.data?.sourceUrl).toBe("https://www.youtube.com/shorts/AbCdEf12345");
  });

  it("正規化 IG 網址、數字與縣市", () => {
    const r = readRestaurantForm(
      form({
        name: "A",
        sourceUrl: "instagram.com/reel/ABC123/?igsh=xyz",
        city: "臺北市",
        budgetMin: "200",
        budgetMax: "350",
        latitude: "25.03301234567",
        longitude: "121.5436",
        walkingMinutes: "5",
        tagIds: ["f0000000-0000-4000-8000-000000000001"],
      }),
    );
    expect(r.data).toMatchObject({
      sourceUrl: "https://www.instagram.com/reel/ABC123/",
      city: "台北市",
      budgetMin: 200,
      budgetMax: 350,
      latitude: 25.0330123,
      walkingMinutes: 5,
    });
  });

  it.each([
    [{ name: "" }, "name"],
    [{ name: "A", sourceUrl: "https://evil.com/reel/x" }, "sourceUrl"],
    [{ name: "A", sourceUrl: "https://www.tiktok.com/@a/video/123" }, "sourceUrl"],
    [{ name: "A", latitude: "25" }, "latitude"],
    [{ name: "A", budgetMin: "500", budgetMax: "100" }, "budgetMax"],
    [{ name: "A", walkingMinutes: "3.5" }, "walkingMinutes"],
    [{ name: "A", googleMapsUrl: "javascript:alert(1)" }, "googleMapsUrl"],
    [{ name: "A", status: "deleted" }, "status"],
  ])("驗證錯誤 %o", (values, field) => {
    const r = readRestaurantForm(form(values));
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.path[0] === field)).toBe(true);
  });
});

describe("extractCoordsFromGoogleMapsUrl", () => {
  it.each([
    ["https://www.google.com/maps/place/xxx/@25.0330,121.5436,17z/data=", { lat: 25.033, lng: 121.5436 }],
    ["https://maps.google.com/?q=22.6273,120.3014", { lat: 22.6273, lng: 120.3014 }],
    ["https://www.google.com/maps/place/x/data=!3d24.1439!4d120.6623", { lat: 24.1439, lng: 120.6623 }],
  ])("%s", (url, expected) => {
    expect(extractCoordsFromGoogleMapsUrl(url)).toEqual(expected);
  });
  it("同時有畫面中心與店家位置時，使用店家位置", () => {
    const url =
      "https://www.google.com/maps/place/%E9%9D%92%E6%B2%90+(%E4%B8%AD%E5%B1%B1%E5%BA%97)/@25.0523946,121.5179828,16.51z/data=!4m10!1m3!11m2!2sGGHKEP1KDXZTg_qAvh1q1z-D1ayyAA!3e2!3m5!1s0x3442a900776b29a1:0xffce93823860ad5!8m2!3d25.0511832!4d121.5201349!16s%2Fg%2F11zj655578?entry=ttu&g_ep=EgoyMDI2MTIwOC4wIKXMDSoASAFQAw%3D%3D";
    expect(extractCoordsFromGoogleMapsUrl(url)).toEqual({ lat: 25.0511832, lng: 121.5201349 });
  });

  it("短網址無法解析", () => {
    expect(extractCoordsFromGoogleMapsUrl("https://maps.app.goo.gl/abc")).toBeNull();
  });
});

import { isGoogleMapsShortLink, parseCoordPair } from "@/lib/validation/restaurant";

describe("parseCoordPair", () => {
  it.each([
    ["25.0330, 121.5436", { lat: 25.033, lng: 121.5436 }],
    ["25.0330,121.5436", { lat: 25.033, lng: 121.5436 }],
    [" 22.6273，120.3014 ", { lat: 22.6273, lng: 120.3014 }],
    ["(24.1439, 120.6623)", { lat: 24.1439, lng: 120.6623 }],
    ["25.03 121.54", { lat: 25.03, lng: 121.54 }],
  ])("%s", (text, expected) => {
    expect(parseCoordPair(text)).toEqual(expected);
  });
  it.each(["25.03", "abc", "95, 121", "25.03, 200", "25.03, 121.5, 3"])("無效：%s", (text) => {
    expect(parseCoordPair(text)).toBeNull();
  });
});

describe("isGoogleMapsShortLink", () => {
  it("辨識手機分享的短網址", () => {
    expect(isGoogleMapsShortLink("https://maps.app.goo.gl/AbCd123")).toBe(true);
    expect(isGoogleMapsShortLink("https://goo.gl/maps/AbCd123")).toBe(true);
    expect(isGoogleMapsShortLink("https://www.google.com/maps/@25,121,17z")).toBe(false);
    expect(isGoogleMapsShortLink("https://evil.com/maps.app.goo.gl/x")).toBe(false);
  });
});
