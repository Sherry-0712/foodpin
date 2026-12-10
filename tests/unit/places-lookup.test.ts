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
    expect(await reverseGeocode(25.0442, 121.5247)).toEqual({ city: "台北市", district: "中正區", address: "台北市中正區忠孝東路一段108號" });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toContain("nominatim.openstreetmap.org/reverse");
    expect(String(url)).toContain("accept-language=zh-TW");
    expect(init.headers["user-agent"]).toMatch(/^FoodPin/);
  });
  it("服務失敗時回傳 null", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("busy", { status: 429 })));
    expect(await reverseGeocode(25, 121)).toBeNull();
  });
});

describe("findNearestStation", () => {
  it("找出最近的站與路線，估算步行時間", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        json({
          elements: [
            { type: "node", id: 1, lat: 25.0414, lon: 121.5437, tags: { name: "忠孝復興" } },
            { type: "node", id: 2, lat: 25.0330, lon: 121.5436, tags: { name: "大安" } },
          ],
        }),
      )
      .mockResolvedValueOnce(
        json({
          elements: [
            { type: "relation", id: 9, tags: { name: "臺北捷運文湖線：動物園 → 南港展覽館", route: "subway" } },
            { type: "relation", id: 10, tags: { name: "臺北捷運淡水信義線：淡水 → 象山", route: "subway" } },
          ],
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const s = await findNearestStation(25.0336, 121.5440);
    expect(s).toMatchObject({ name: "大安", line: "文湖線", walkingMinutes: 1 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
  it("附近沒有捷運站", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(json({ elements: [] })));
    expect(await findNearestStation(23.5, 121)).toBeNull();
  });
  it("查不到路線時仍回傳站名", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(json({ elements: [{ type: "node", id: 1, lat: 22.6273, lon: 120.3014, tags: { name: "美麗島" } }] }))
        .mockRejectedValueOnce(new Error("timeout")),
    );
    expect(await findNearestStation(22.628, 120.302)).toMatchObject({ name: "美麗島", line: null });
  });
});
