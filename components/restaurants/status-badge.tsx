import { Badge } from "@/components/ui/badge";
import { RESTAURANT_STATUS_META, statusLabel, type PlaceKind, type RestaurantStatus } from "@/lib/constants/restaurant";

export function StatusBadge({
  status,
  kind = "restaurant",
  className,
}: {
  status: RestaurantStatus;
  kind?: PlaceKind;
  className?: string;
}) {
  return (
    <Badge variant={RESTAURANT_STATUS_META[status].badge} className={className}>
      {statusLabel(status, kind)}
    </Badge>
  );
}
