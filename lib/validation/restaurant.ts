import { z } from "zod";

import { PLACE_KINDS, RESTAURANT_STATUSES } from "@/lib/constants/restaurant";
import { parseSourceUrl } from "@/lib/source-links";

/** 選填文字：去空白，空字串轉 null */
const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label}最多 ${max} 個字`)
    .transform((v) => (v === "" ? null : v));

/** 選填整數 */
const optionalInt = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === "") return null;
      const n = Number(v);
      if (!Number.isInteger(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: `${label}需為 ${min}–${max} 的整數` });
        return z.NEVER;
      }
      return n;
    });

/** 選填小數（經緯度） */
const optionalCoord = (min: number, max: number, label: string) =>
  z
    .string()
    .trim()
    .transform((v, ctx) => {
      if (v === "") return null;
      const n = Number(v);
      if (!Number.isFinite(n) || n < min || n > max) {
        ctx.addIssue({ code: "custom", message: `${label}需介於 ${min} 到 ${max}` });
        return z.NEVER;
      }
      return Math.round(n * 1e7) / 1e7;
    });

export const restaurantFormSchema = z
  .object({
    kind: z.enum(PLACE_KINDS, { message: "種類不正確" }),
    name: z.string().trim().min(1, "請輸入名稱").max(100, "名稱最多 100 個字"),
    sourceUrl: z
      .string()
      .trim()
      .max(1000, "連結太長")
      .transform((v, ctx) => {
        if (v === "") return null;
        const parsed = parseSourceUrl(v);
        if (!parsed) {
          ctx.addIssue({ code: "custom", message: "請貼上 IG Reels、IG 貼文或 YouTube Shorts 的連結" });
          return z.NEVER;
        }
        return parsed.url;
      }),
    coverImagePath: optionalText(500, "圖片路徑"),
    city: optionalText(20, "縣市").transform((v) => v?.replace(/臺/g, "台") ?? null),
    district: optionalText(20, "行政區").transform((v) => v?.replace(/臺/g, "台") ?? null),
    address: optionalText(200, "地址"),
    latitude: optionalCoord(-90, 90, "緯度"),
    longitude: optionalCoord(-180, 180, "經度"),
    googleMapsUrl: optionalText(1000, "Google Maps 網址").refine(
      (v) => v === null || /^https:\/\//.test(v),
      "Google Maps 網址需以 https:// 開頭",
    ),
    nearestMrtStation: optionalText(50, "捷運站"),
    mrtLine: optionalText(50, "捷運路線"),
    walkingMinutes: optionalInt(0, 180, "步行時間"),
    cuisineType: optionalText(50, "類型"),
    budgetMin: optionalInt(0, 1_000_000, "預算"),
    budgetMax: optionalInt(0, 1_000_000, "預算"),
    visitDuration: optionalText(50, "建議停留時間"),
    openingHours: optionalText(300, "營業／開放時間"),
    description: optionalText(2000, "介紹"),
    sharedNotes: optionalText(2000, "共同備註"),
    status: z.enum(RESTAURANT_STATUSES, { message: "收藏狀態不正確" }),
    tagIds: z.array(z.uuid()).max(20, "最多 20 個標籤"),
  })
  .superRefine((v, ctx) => {
    if ((v.latitude === null) !== (v.longitude === null)) {
      ctx.addIssue({ code: "custom", path: ["latitude"], message: "經度和緯度需要同時填寫" });
    }
    if (v.budgetMin !== null && v.budgetMax !== null && v.budgetMax < v.budgetMin) {
      ctx.addIssue({ code: "custom", path: ["budgetMax"], message: "上限不能小於下限" });
    }
  });

export type RestaurantFormValues = z.infer<typeof restaurantFormSchema>;

/** 從 FormData 讀取餐廳表單 */
export function readRestaurantForm(formData: FormData) {
  const text = (k: string) => {
    const v = formData.get(k);
    return typeof v === "string" ? v : "";
  };
  return restaurantFormSchema.safeParse({
    kind: text("kind") || "restaurant",
    name: text("name"),
    sourceUrl: text("sourceUrl"),
    coverImagePath: text("coverImagePath"),
    city: text("city"),
    district: text("district"),
    address: text("address"),
    latitude: text("latitude"),
    longitude: text("longitude"),
    googleMapsUrl: text("googleMapsUrl"),
    nearestMrtStation: text("nearestMrtStation"),
    mrtLine: text("mrtLine"),
    walkingMinutes: text("walkingMinutes"),
    cuisineType: text("cuisineType"),
    budgetMin: text("budgetMin"),
    budgetMax: text("budgetMax"),
    visitDuration: text("visitDuration"),
    openingHours: text("openingHours"),
    description: text("description"),
    sharedNotes: text("sharedNotes"),
    status: text("status") || "want_to_visit",
    tagIds: formData.getAll("tagIds").filter((v): v is string => typeof v === "string"),
  });
}

/**
 * 從 Google Maps 網址嘗試取出座標（只解析網址文字，不呼叫任何 API）。
 * 支援 .../@25.03,121.56,17z 與 ?q=25.03,121.56 格式。
 */
export function extractCoordsFromGoogleMapsUrl(url: string): { lat: number; lng: number } | null {
  // 優先順序：!3d!4d（店家的實際位置）→ ?q=（指定地點）→ @（地圖畫面中心，可能偏移）
  const patterns = [
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
    /[?&](?:q|query|ll|destination)=(-?\d{1,2}\.\d+)(?:,|%2C)\s*(-?\d{1,3}\.\d+)/i,
    /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/,
  ];
  for (const re of patterns) {
    const m = url.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lng = Number(m[2]);
      if (Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
    }
  }
  return null;
}

/** 解析「25.0330, 121.5436」這種座標字串（Google Maps 右鍵複製的格式），也接受全形逗號與空白分隔 */
export function parseCoordPair(text: string): { lat: number; lng: number } | null {
  const m = text.trim().match(/^\(?\s*(-?\d{1,2}(?:\.\d+)?)\s*[,，\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*\)?$/);
  if (!m) return null;
  const lat = Number(m[1]);
  const lng = Number(m[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

/** 是否為 Google Maps 短網址（手機分享按鈕產生的格式） */
export function isGoogleMapsShortLink(url: string): boolean {
  return /^https:\/\/(maps\.app\.goo\.gl|goo\.gl\/maps)\//i.test(url.trim());
}
