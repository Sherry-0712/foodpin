/**
 * 跨空間複製：決定每間餐廳在目標空間要「複製」還是「略過」（純函式，方便測試）。
 * 規則與新增餐廳的重複判斷一致：
 *   - 同一支影片／貼文（平台＋代碼相同）→ 略過
 *   - 同名（不分大小寫）且同行政區，或任一方沒填行政區 → 略過
 */

export type CopySource = {
  id: string;
  name: string;
  district: string | null;
  sourcePlatform: string | null;
  sourceKey: string | null;
  tagNames: string[];
};

export type TargetExisting = {
  id: string;
  name: string;
  district: string | null;
  sourcePlatform: string | null;
  sourceKey: string | null;
};

export type CopyDecision =
  | { action: "copy"; source: CopySource; tagIds: string[] }
  | { action: "skip"; source: CopySource; existingId: string; reason: "source" | "name" };

const norm = (s: string) => s.trim().toLowerCase();

export function planCopies(
  sources: CopySource[],
  existing: TargetExisting[],
  targetTags: { id: string; name: string }[],
): CopyDecision[] {
  const tagByName = new Map(targetTags.map((t) => [norm(t.name), t.id]));
  // 這一批裡先複製的餐廳也要算進去，避免一次選到兩間重複的
  const known = [...existing];
  const decisions: CopyDecision[] = [];

  for (const src of sources) {
    const sameSource =
      src.sourcePlatform && src.sourceKey
        ? known.find((e) => e.sourcePlatform === src.sourcePlatform && e.sourceKey === src.sourceKey)
        : undefined;
    if (sameSource) {
      decisions.push({ action: "skip", source: src, existingId: sameSource.id, reason: "source" });
      continue;
    }
    const sameName = known.find(
      (e) => norm(e.name) === norm(src.name) && (!e.district || !src.district || e.district === src.district),
    );
    if (sameName) {
      decisions.push({ action: "skip", source: src, existingId: sameName.id, reason: "name" });
      continue;
    }
    const tagIds = [...new Set(src.tagNames.map((n) => tagByName.get(norm(n))).filter((id): id is string => Boolean(id)))];
    decisions.push({ action: "copy", source: src, tagIds });
    known.push({ id: `pending-${src.id}`, name: src.name, district: src.district, sourcePlatform: src.sourcePlatform, sourceKey: src.sourceKey });
  }
  return decisions;
}
