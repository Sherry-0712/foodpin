import { afterEach, describe, expect, it, vi } from "vitest";

import { resolveGoogleMapsLink } from "@/lib/maps/resolve-link";

function redirect(location: string) {
  return new Response(null, { status: 302, headers: { location } });
}

afterEach(() => vi.unstubAllGlobals());

describe("resolveGoogleMapsLink", () => {
  it("跟隨短網址轉址並取出座標", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(
      redirect("https://www.google.com/maps/place/%E5%B7%B7%E5%8F%A3/@25.0330,121.5436,17z/data=!3m1"),
    );
    vi.stubGlobal("fetch", fetchMock);
    const r = await resolveGoogleMapsLink("https://maps.app.goo.gl/AbCd123");
    expect(r?.coords).toEqual({ lat: 25.033, lng: 121.5436 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]).toMatchObject({ redirect: "manual" });
  });

  it("多次轉址", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(redirect("https://maps.google.com/?cid=123"))
        .mockResolvedValueOnce(redirect("https://www.google.com/maps/place/x/data=!3d22.6273!4d120.3014")),
    );
    expect((await resolveGoogleMapsLink("https://maps.app.goo.gl/x"))?.coords).toEqual({ lat: 22.6273, lng: 120.3014 });
  });

  it("不跟隨到 Google 以外的網域", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(redirect("https://evil.example.com/@25.03,121.54,17z"));
    vi.stubGlobal("fetch", fetchMock);
    const r = await resolveGoogleMapsLink("https://maps.app.goo.gl/x");
    expect(r?.coords).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each(["http://maps.app.goo.gl/x", "https://evil.com/x", "https://169.254.169.254/", "not a url"])(
    "拒絕連線：%s",
    async (url) => {
      const fetchMock = vi.fn();
      vi.stubGlobal("fetch", fetchMock);
      expect(await resolveGoogleMapsLink(url)).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("網路錯誤時回傳 null", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValueOnce(new Error("timeout")));
    expect(await resolveGoogleMapsLink("https://maps.app.goo.gl/x")).toBeNull();
  });

  it("最多跟隨 4 次轉址", async () => {
    const fetchMock = vi.fn().mockImplementation(async () => redirect("https://maps.app.goo.gl/loop"));
    vi.stubGlobal("fetch", fetchMock);
    const r = await resolveGoogleMapsLink("https://maps.app.goo.gl/loop");
    expect(r?.coords).toBeNull();
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(5);
  });
});
