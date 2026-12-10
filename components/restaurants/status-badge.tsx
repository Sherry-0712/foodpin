import { Badge } from "@/components/ui/badge";
import { RESTAURANT_STATUS_META, type RestaurantStatus } from "@/lib/constants/restaurant";

export function StatusBadge({ status, className }: { status: RestaurantStatus; className?: string }) {
  const meta = RESTAURANT_STATUS_META[status];
  return (
    <Badge variant={meta.badge} className={className}>
      {meta.label}
    </Badge>
  );
}
