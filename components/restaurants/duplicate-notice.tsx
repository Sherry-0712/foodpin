import Link from "next/link";
import { CopyCheck } from "lucide-react";

import type { DuplicateCandidate } from "@/lib/data/restaurants";
import { routes } from "@/lib/routes";

export function DuplicateNotice({
  workspaceId,
  duplicates,
  children,
}: {
  workspaceId: string;
  duplicates: DuplicateCandidate[];
  children?: React.ReactNode;
}) {
  if (!duplicates.length) return null;
  const sameSource = duplicates.some((d) => d.reason === "source");
  return (
    <div className="space-y-3 rounded-xl border border-status-want/40 bg-status-want/10 p-4 text-sm">
      <p className="flex items-start gap-2 font-medium text-[#7a5822]">
        <CopyCheck className="mt-0.5 size-4 shrink-0" />
        {sameSource ? "這支影片／貼文已經收藏過了" : "這個空間可能已經收藏過這間餐廳"}
      </p>
      <ul className="space-y-1.5">
        {duplicates.map((d) => (
          <li key={d.id}>
            <Link
              href={`${routes.restaurants(workspaceId)}/${d.id}`}
              target="_blank"
              className="font-medium text-primary underline-offset-4 hover:underline"
            >
              查看「{d.name}」{d.district ? `（${d.district}）` : ""}
            </Link>
          </li>
        ))}
      </ul>
      {children}
    </div>
  );
}
