"use client";

import dynamic from "next/dynamic";

import type { RestaurantMapProps } from "@/lib/maps/types";
import { cn } from "@/lib/utils";

/**
 * 地圖元件的進入點（與地圖服務無關）。
 * 目前使用 Leaflet + OpenStreetMap；Leaflet 需要瀏覽器的 window，因此不在伺服器端渲染。
 * 之後改用 Google Maps JavaScript API 時，只要把下面的 import 換成新的實作。
 */
const LeafletMap = dynamic(() => import("./leaflet-map"), {
  ssr: false,
  loading: () => <div className="size-full animate-pulse bg-muted" aria-label="地圖載入中" />,
});

export function RestaurantMap(props: RestaurantMapProps) {
  return (
    <div className={cn("relative", props.className)}>
      <LeafletMap {...props} className="absolute inset-0" />
    </div>
  );
}
