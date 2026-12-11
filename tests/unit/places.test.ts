import { describe, expect, it } from "vitest";

import {
  cleanStationName,
  distanceMeters,
  estimateWalkingMinutes,
  lineNameFromRoute,
  parseNominatimAddress,
  pickLine,
  pickNearestStation,
  linesForStation,
  type OverpassElement,
  placeNameFromGoogleMapsUrl,
} from "@/lib/places/parse";

describe("parseNominatimAddress", () => {
  it("台北市（suburb 為行政區）", () => {
    expect(
      parseNominatimAddress({ house_number: "108", road: "忠孝東路一段", suburb: "中正區", city: "臺北市", postcode: "100", country: "臺灣" }),
    ).toEqual({ city: "台北市", district: "中正區", address: "台北市中正區忠孝東路一段108號" });
  });
  it("新北市（town 為行政區、門牌已含號）", () => {
    expect(parseNominatimAddress({ house_number: "7號", road: "文化路一段", village: "留侯里", town: "板橋區", city: "新北市" })).toEqual({
      city: "新北市",
      district: "板橋區",
      address: "新北市板橋區文化路一段7號",
    });
  });
  it("縣（county）與鄉鎮", () => {
    expect(parseNominatimAddress({ road: "中山路", town: "羅東鎮", county: "宜蘭縣" })).toEqual({
      city: "宜蘭縣",
      district: "羅東鎮",
      address: "宜蘭縣羅東鎮中山路",
    });
  });
  it("沒有路名時不組地址", () => {
    expect(parseNominatimAddress({ suburb: "大安區", city: "臺北市" })).toEqual({ city: "台北市", district: "大安區", address: null });
    expect(parseNominatimAddress(null)).toEqual({ city: null, district: null, address: null });
  });
});

describe("cleanStationName", () => {
  it.each([
    [{ name: "大安" }, "大安"],
    [{ name: "忠孝復興站" }, "忠孝復興"],
    [{ name: "臺北車站" }, "台北車站"],
    [{ name: "Daan", "name:zh": "大安" }, "大安"],
    [{ name: "市政府 (Taipei City Hall)" }, "市政府"],
  ])("%o → %s", (tags, expected) => {
    expect(cleanStationName(tags)).toBe(expected);
  });
});

describe("pickNearestStation", () => {
  it("挑出最近的站並計算距離", () => {
    const origin = { lat: 25.0336, lng: 121.5436 };
    const best = pickNearestStation(
      [
        { type: "node", id: 1, lat: 25.0335, lon: 121.5434, tags: { name: "大安", railway: "station", station: "subway" } },
        { type: "node", id: 2, lat: 25.0414, lon: 121.5437, tags: { name: "忠孝復興", railway: "station", station: "subway" } },
        { type: "node", id: 3, lat: 25.03, lon: 121.54 },
        // 台鐵車站不算捷運站
        { type: "node", id: 4, lat: 25.0336, lon: 121.5436, tags: { name: "某台鐵站", railway: "station", train: "yes" } },
      ],
      origin,
    );
    expect(best?.name).toBe("大安");
    expect(best?.distance).toBeLessThan(50);
  });
  it("沒有站時回傳 null", () => {
    expect(pickNearestStation([], { lat: 0, lng: 0 })).toBeNull();
  });
});

describe("lineNameFromRoute / pickLine", () => {
  it.each([
    [{ name: "臺北捷運板南線：頂埔 → 南港展覽館" }, "板南線"],
    [{ name: "臺北捷運文湖線 (往動物園)" }, "文湖線"],
    [{ name: "高雄捷運紅線: 小港 => 岡山" }, "紅線"],
    [{ "name:zh": "淡水信義線" }, "淡水信義線"],
  ])("%o → %s", (tags, expected) => {
    expect(lineNameFromRoute(tags)).toBe(expected);
  });
  it("同一條線不同方向只算一次", () => {
    expect(pickLine([{ tags: { name: "臺北捷運文湖線：動物園 → 南港展覽館" } }, { tags: { name: "臺北捷運文湖線：南港展覽館 → 動物園" } }])).toBe("文湖線");
  });
});

describe("distance / walking", () => {
  it("距離與步行時間", () => {
    const d = distanceMeters({ lat: 25.0336, lng: 121.5436 }, { lat: 25.0414, lng: 121.5437 });
    expect(d).toBeGreaterThan(850);
    expect(d).toBeLessThan(880);
    expect(estimateWalkingMinutes(d)).toBe(14);
    expect(estimateWalkingMinutes(10)).toBe(1);
  });
});

describe("placeNameFromGoogleMapsUrl", () => {
  it.each([
    ["https://www.google.com/maps/place/%E9%BC%8E%E6%B3%B0%E8%B1%90/@25.03,121.5,17z", "鼎泰豐"],
    ["https://www.google.com/maps/place/Din+Tai+Fung/@25.03,121.5,17z", "Din Tai Fung"],
    ["https://www.google.com/maps/place/25.033,121.543/@25.03,121.5,17z", null],
    ["https://www.google.com/maps/@25.03,121.5,17z", null],
  ])("%s", (url, expected) => {
    expect(placeNameFromGoogleMapsUrl(url)).toBe(expected);
  });
});

describe("linesForStation", () => {
  const station = { id: 1, name: "大安", lat: 25.033, lng: 121.5436, distance: 50 };
  it("透過附近的停靠點找到路線", () => {
    const elements: OverpassElement[] = [
      { type: "node", id: 1, lat: 25.033, lon: 121.5436, tags: { name: "大安", railway: "station", station: "subway" } },
      { type: "node", id: 11, lat: 25.0331, lon: 121.5437 },
      { type: "node", id: 99, lat: 25.06, lon: 121.55 },
      { type: "relation", id: 100, tags: { route: "subway", name: "臺北捷運文湖線：動物園 → 南港展覽館" }, members: [{ type: "node", ref: 11, role: "stop" }] },
      { type: "relation", id: 101, tags: { route: "subway", name: "臺北捷運板南線" }, members: [{ type: "node", ref: 99, role: "stop" }] },
      { type: "relation", id: 102, tags: { route: "train", name: "台鐵縱貫線" }, members: [{ type: "node", ref: 11, role: "stop" }] },
    ];
    expect(linesForStation(elements, station)).toBe("文湖線");
  });
  it("找不到路線時回傳 null", () => {
    expect(linesForStation([], station)).toBeNull();
  });
});

import {
  addressQueryVariants,
  cleanTaiwanAddress,
  parseTaiwanAddress,
  placeTextFromGoogleMapsUrl,
} from "@/lib/places/parse";

describe("placeTextFromGoogleMapsUrl（手機分享連結展開後）", () => {
  it.each([
    [
      "https://maps.google.com/?q=%E9%9D%92%E6%B2%90+(%E4%B8%AD%E5%B1%B1%E5%BA%97),+104%E5%8F%B0%E7%81%A3%E5%8F%B0%E5%8C%97%E5%B8%82%E4%B8%AD%E5%B1%B1%E5%8D%80%E5%8D%97%E4%BA%AC%E8%A5%BF%E8%B7%AF12%E5%B7%B713%E5%BC%847%E8%99%9F&ftid=0x3442a9:0xffce&entry=gps",
      { name: "青沐 (中山店)", address: "台北市中山區南京西路12巷13弄7號" },
    ],
    ["https://maps.google.com/?q=臺北市大安區忠孝東路四段100號&entry=gps", { name: null, address: "台北市大安區忠孝東路四段100號" }],
    ["https://maps.google.com/?q=鼎泰豐&entry=gps", { name: "鼎泰豐", address: null }],
    ["https://www.google.com/maps/place/%E9%BC%8E%E6%B3%B0%E8%B1%90/data=!4m2!3m1!1s0x0:0x0", { name: "鼎泰豐", address: null }],
    ["https://maps.google.com/?q=25.03,121.54", { name: null, address: null }],
  ])("%s", (url, expected) => {
    expect(placeTextFromGoogleMapsUrl(url)).toEqual(expected);
  });
});

describe("台灣地址整理", () => {
  it("cleanTaiwanAddress", () => {
    expect(cleanTaiwanAddress("104台灣台北市中山區南京西路 12 巷")).toBe("台北市中山區南京西路12巷");
    expect(cleanTaiwanAddress("台灣 臺中市西區")).toBe("台中市西區");
  });
  it("parseTaiwanAddress", () => {
    expect(parseTaiwanAddress("台北市中山區南京西路12巷")).toEqual({ city: "台北市", district: "中山區" });
    expect(parseTaiwanAddress("新北市板橋區文化路一段7號")).toEqual({ city: "新北市", district: "板橋區" });
    expect(parseTaiwanAddress("宜蘭縣羅東鎮中正路")).toEqual({ city: "宜蘭縣", district: "羅東鎮" });
    expect(parseTaiwanAddress("南京西路12巷")).toEqual({ city: null, district: null });
  });
  it("addressQueryVariants", () => {
    expect(addressQueryVariants("台北市中山區南京西路12巷13弄7號2樓")).toEqual([
      "台北市中山區南京西路12巷13弄7號2樓",
      "台北市中山區南京西路12巷13弄7號",
      "台北市中山區南京西路12巷13弄",
    ]);
  });
});
