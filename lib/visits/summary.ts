export type RatingSummary = { average: number | null; ratedCount: number; visitCount: number };

/** 平均評分（只計算有評分的紀錄），四捨五入到小數一位 */
export function summarizeRatings(visits: { rating: number | null }[]): RatingSummary {
  const rated = visits.map((v) => v.rating).filter((r): r is number => r !== null);
  const average = rated.length ? Math.round((rated.reduce((s, r) => s + r, 0) / rated.length) * 10) / 10 : null;
  return { average, ratedCount: rated.length, visitCount: visits.length };
}
