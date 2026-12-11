import { Camera, UtensilsCrossed, type LucideProps } from "lucide-react";

import type { PlaceKind } from "@/lib/constants/restaurant";

/** 餐廳＝刀叉、景點＝相機（與地圖標記內的圖示相同） */
export function PlaceKindIcon({ kind, ...props }: LucideProps & { kind: PlaceKind }) {
  const Icon = kind === "attraction" ? Camera : UtensilsCrossed;
  return <Icon aria-hidden {...props} />;
}
