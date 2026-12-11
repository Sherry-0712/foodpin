import { afterEach, describe, expect, it, vi } from "vitest";

import { findNearestStation, reverseGeocode } from "@/lib/places/lookup";

afterEach(() => vi.unstubAllGlobals());

const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });

describe("reverseGeocode", () => {
  it("呼叫 Nominatim 並整理地址", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      json({ address: { house_number: "108", road: "忠孝東路一段", suburb: "中正區", city: "臺北市" } }),
    );
    vi.stubGlobal("fetch", fetchMock);
    expect(await reverseGeocode(25.0442, 121.5247)).toEqual({
      ok: true,
      data: { city: "台北市", district: "中正區", address: "台北市中正區忠孝東路一段108號" },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("nominatim.openstreetmap.org/reverse");
    expect(String(url)).toContain("accept-language=zh-TW");
    expect(init.headers["user-agent"]).toMatch(/^FoodPin/);
  });
  it("服務失敗時回傳 null", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("busy", { status: 429 })));
    expect(await reverseGeocode(25, 121)).toEqual({ ok: false, reason: "unavailable" });
  });
});

describe("findNearestStation", () => {
  const response = {
    elements: [
      { type: "node", id: 1, lat: 25.0414, lon: 121.5437, tags: { name: "忠孝復興", railway: "station", station: "subway" } },
      { type: "node", id: 2, lat: 25.033, lon: 121.5436, tags: { name: "大安", railway: "station", station: "subway" } },
      { type: "node", id: 21, lat: 25.0331, lon: 121.5435 },
      { type: "relation", id: 9, tags: { name: "臺北捷運文湖線：動物園 → 南港展覽館", route: "subway" }, members: [{ type: "node", ref: 21, role: "stop" }] },
    ],
  };

  it("一次查詢就找出最近的站、路線與步行時間", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(json(response));
    vi.stubGlobal("fetch", fetchMock);
    expect(await findNearestStation(25.0336, 121.544)).toEqual({
      ok: true,
      data: { name: "大安", line: "文湖線", walkingMinutes: 1, distance: 78 },
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const body = new URLSearchParams(String(fetchMock.mock.calls[0][1].body)).get("data") ?? "";
    expect(body).toContain("out body");
  });

  it("主要伺服器失敗時改用備援伺服器", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("busy", { status: 504 }))
      .mockResolvedValueOnce(json(response));
    vi.stubGlobal("fetch", fetchMock);
    expect((await findNearestStation(25.0336, 121.544)).ok).toBe(true);
    expect(fetchMock.mock.calls[1][0]).toContain("kumi.systems");
  });

  it("全部伺服器逾時時回報 timeout", async () => {
    const err = Object.assign(new Error("timed out"), { name: "TimeoutError" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(err));
    expect(await findNearestStation(25, 121)).toEqual({ ok: false, reason: "timeout" });
  });

  it("附近沒有捷運站", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ elements: [] })));
    expect(await findNearestStation(23.5, 121)).toEqual({ ok: true, data: null });
  });
});

import { geocodeAddress } from "@/lib/places/lookup";

describe("geocodeAddress", () => {
  it("完整地址找得到", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(json([{ lat: "25.0511", lon: "121.5201" }])));
    expect(await geocodeAddress(["台北市中山區南京西路12巷13弄7號"])).toEqual({
      ok: true,
      data: { lat: 25.0511, lng: 121.5201, precision: "exact" },
    });
  });
  it("找不到時改用較簡略的地址", async () => {
    vi.useFakeTimers();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(json([]))
      .mockResolvedValueOnce(json([{ lat: "25.05", lon: "121.52" }]));
    vi.stubGlobal("fetch", fetchMock);
    const p = geocodeAddress(["A路7號", "A路"]);
    await vi.advanceTimersByTimeAsync(1200);
    expect(await p).toEqual({ ok: true, data: { lat: 25.05, lng: 121.52, precision: "street" } });
    const second = new URL(String(fetchMock.mock.calls[1][0]));
    expect(second.searchParams.get("q")).toBe("A路");
    expect(second.searchParams.get("countrycodes")).toBe("tw");
    vi.useRealTimers();
  });
  it("全部找不到", async () => {
    vi.useFakeTimers();
    vi.stubGlobal("fetch", vi.fn().mockImplementation(async () => json([])));
    const p = geocodeAddress(["X", "Y"]);
    await vi.advanceTimersByTimeAsync(1200);
    expect(await p).toEqual({ ok: true, data: null });
    vi.useRealTimers();
  });
});
