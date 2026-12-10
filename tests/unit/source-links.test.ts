import { describe, expect, it } from "vitest";

import { parseSourceUrl, sourceLabel } from "@/lib/source-links";

describe("parseSourceUrl", () => {
  it.each([
    ["https://www.instagram.com/reel/C9abc_D-12/?igsh=MTZ4", "instagram", "reel", "C9abc_D-12", "https://www.instagram.com/reel/C9abc_D-12/"],
    ["https://instagram.com/reels/XYZ123", "instagram", "reel", "XYZ123", "https://www.instagram.com/reel/XYZ123/"],
    ["instagram.com/reel/ABC", "instagram", "reel", "ABC", "https://www.instagram.com/reel/ABC/"],
    ["http://m.instagram.com/p/POST1/", "instagram", "post", "POST1", "https://www.instagram.com/p/POST1/"],
    ["https://www.instagram.com/foodie.tw/reel/USR1/", "instagram", "reel", "USR1", "https://www.instagram.com/reel/USR1/"],
    ["https://youtube.com/shorts/AbCdEf12345?si=xyz", "youtube", "short", "AbCdEf12345", "https://www.youtube.com/shorts/AbCdEf12345"],
    ["https://m.youtube.com/shorts/AbCdEf12345", "youtube", "short", "AbCdEf12345", "https://www.youtube.com/shorts/AbCdEf12345"],
    ["youtube.com/shorts/AbCdEf12345", "youtube", "short", "AbCdEf12345", "https://www.youtube.com/shorts/AbCdEf12345"],
    ["https://youtu.be/AbCdEf12345?si=abc", "youtube", "video", "AbCdEf12345", "https://www.youtube.com/watch?v=AbCdEf12345"],
    ["https://www.youtube.com/watch?v=AbCdEf12345&t=30s", "youtube", "video", "AbCdEf12345", "https://www.youtube.com/watch?v=AbCdEf12345"],
    ["https://www.youtube.com/watch?feature=share&v=AbCdEf12345", "youtube", "video", "AbCdEf12345", "https://www.youtube.com/watch?v=AbCdEf12345"],
    ["這間超好吃！https://youtube.com/shorts/AbCdEf12345?si=xyz 快去", "youtube", "short", "AbCdEf12345", "https://www.youtube.com/shorts/AbCdEf12345"],
  ])("%s", (input, platform, kind, key, url) => {
    expect(parseSourceUrl(input)).toEqual({ platform, kind, key, url });
  });

  it.each([
    "",
    "https://www.instagram.com/foodie.tw/",
    "https://www.youtube.com/@foodchannel",
    "https://evil.com/reel/ABC",
    "https://instagram.com.evil.com/reel/ABC",
    "https://youtube.com.evil.com/shorts/AbCdEf12345",
    "https://www.tiktok.com/@user/video/1234567890",
    "javascript:alert(1)",
  ])("不支援：%s", (input) => {
    expect(parseSourceUrl(input)).toBeNull();
  });
});

describe("sourceLabel", () => {
  it("依平台顯示按鈕文字", () => {
    expect(sourceLabel("https://www.instagram.com/reel/A/")).toBe("IG Reels");
    expect(sourceLabel("https://www.instagram.com/p/A/")).toBe("IG 貼文");
    expect(sourceLabel("https://www.youtube.com/shorts/AbCdEf12345")).toBe("YT Shorts");
    expect(sourceLabel(null)).toBeNull();
  });
});

import { resolveCoverUrl, youtubeThumbnailUrl } from "@/lib/source-links";

describe("youtubeThumbnailUrl / resolveCoverUrl", () => {
  it("YouTube 連結產生縮圖網址", () => {
    expect(youtubeThumbnailUrl("https://youtube.com/shorts/AbCdEf12345?si=x")).toBe("https://i.ytimg.com/vi/AbCdEf12345/hqdefault.jpg");
    expect(youtubeThumbnailUrl("https://youtu.be/AbCdEf12345")).toBe("https://i.ytimg.com/vi/AbCdEf12345/hqdefault.jpg");
  });
  it("Instagram 沒有縮圖", () => {
    expect(youtubeThumbnailUrl("https://www.instagram.com/reel/ABC/")).toBeNull();
    expect(youtubeThumbnailUrl(null)).toBeNull();
  });
  it("自己上傳的照片優先", () => {
    const signed = new Map([["ws/restaurants/a.webp", "https://signed/a"]]);
    expect(resolveCoverUrl("ws/restaurants/a.webp", "https://youtu.be/AbCdEf12345", signed)).toBe("https://signed/a");
    expect(resolveCoverUrl(null, "https://youtu.be/AbCdEf12345", signed)).toBe("https://i.ytimg.com/vi/AbCdEf12345/hqdefault.jpg");
    // 簽發失敗（例如檔案已刪除）時退回 YouTube 縮圖
    expect(resolveCoverUrl("ws/restaurants/missing.webp", "https://youtu.be/AbCdEf12345", signed)).toBe("https://i.ytimg.com/vi/AbCdEf12345/hqdefault.jpg");
    expect(resolveCoverUrl(null, null, signed)).toBeNull();
  });
});
