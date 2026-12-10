import { googleMapsNavigation } from "./navigation";
import type { MapTileProvider, NavigationProvider } from "./types";

export const openStreetMapTiles: MapTileProvider = {
  id: "osm",
  tileUrl: "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png",
  attribution:
    '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  maxZoom: 19,
};

/** 目前使用的地圖服務；更換服務只需修改這裡 */
export const mapConfig: {
  tiles: MapTileProvider;
  navigation: NavigationProvider;
  /** 台北車站附近，作為沒有任何座標時的預設中心 */
  defaultCenter: { lat: number; lng: number };
  defaultZoom: number;
} = {
  tiles: openStreetMapTiles,
  navigation: googleMapsNavigation,
  defaultCenter: { lat: 25.0478, lng: 121.517 },
  defaultZoom: 12,
};
