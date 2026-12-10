import { describe, expect, it } from "vitest";

import { getValidLatLng, googleMapsNavigation } from "@/lib/maps/navigation";

describe("googleMapsNavigation.directionsUrl", () => {
  it("有經緯度時優先使用經緯度", () => {
    const url = googleMapsNavigation.directionsUrl({
      name: "阜杭豆漿",
      address: "台北市中正區忠孝東路一段108號",
      latitude: 25.0442,
      longitude: 121.5247,
    });
    expect(url).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=25.0442%2C121.5247",
    );
  });

  it("沒有經緯度時使用店名＋地址", () => {
    const url = googleMapsNavigation.directionsUrl({
      name: "阜杭豆漿",
      address: "台北市中正區忠孝東路一段108號",
    });
    const params = new URL(url!).searchParams;
    expect(params.get("destination")).toBe("阜杭豆漿 台北市中正區忠孝東路一段108號");
  });

  it("地址已包含店名時不重複", () => {
    const url = googleMapsNavigation.directionsUrl({
      name: "阜杭豆漿",
      address: "阜杭豆漿 台北市中正區",
    });
    expect(new URL(url!).searchParams.get("destination")).toBe("阜杭豆漿 台北市中正區");
  });

  it("什麼都沒有時回傳 null", () => {
    expect(googleMapsNavigation.directionsUrl({})).toBeNull();
  });
});

describe("getValidLatLng", () => {
  it.each([
    [{ latitude: null, longitude: 121 }],
    [{ latitude: 0, longitude: 0 }],
    [{ latitude: 91, longitude: 121 }],
    [{ latitude: 25, longitude: Number.NaN }],
  ])("無效座標回傳 null：%o", (place) => {
    expect(getValidLatLng(place)).toBeNull();
  });
});

describe("googleMapsNavigation.searchUrl", () => {
  it("產生搜尋連結", () => {
    const url = googleMapsNavigation.searchUrl({ address: "高雄市鹽埕區" });
    expect(url).toBe(
      "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("高雄市鹽埕區"),
    );
  });
});
