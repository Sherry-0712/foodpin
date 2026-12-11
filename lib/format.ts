const dateFormatter = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  year: "numeric",
  month: "numeric",
  day: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatDate(value: string | Date): string {
  return dateFormatter.format(new Date(value));
}

export function formatDateTime(value: string | Date): string {
  return dateTimeFormatter.format(new Date(value));
}

/** 「還有 3 天」「還有 5 小時」「已過期」 */
export function formatTimeLeft(value: string | Date, now: Date = new Date()): string {
  const ms = new Date(value).getTime() - now.getTime();
  if (ms <= 0) return "已過期";
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 1) return "不到 1 小時";
  if (hours < 24) return `還有 ${hours} 小時`;
  return `還有 ${Math.floor(hours / 24)} 天`;
}

/** 預算顯示：$200–350、$200 起、$350 以內 */
/** 景點的門票／費用：0 元顯示為「免費」 */
export function formatCost(kind: "restaurant" | "attraction", min: number | null, max: number | null): string | null {
  if (kind === "attraction" && (min ?? 0) === 0 && (max ?? 0) === 0 && (min !== null || max !== null)) return "免費";
  return formatBudget(min, max);
}

export function formatBudget(min: number | null, max: number | null): string | null {
  const n = (v: number) => v.toLocaleString("zh-TW");
  if (min !== null && max !== null) return min === max ? `$${n(min)}` : `$${n(min)}–${n(max)}`;
  if (min !== null) return `$${n(min)} 起`;
  if (max !== null) return `$${n(max)} 以內`;
  return null;
}

export function formatRegion(city: string | null, district: string | null): string | null {
  const parts = [city, district].filter(Boolean);
  return parts.length ? parts.join(" ") : null;
}
