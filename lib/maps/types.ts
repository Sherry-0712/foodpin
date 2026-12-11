import type { PlaceKind } from "@/lib/constants/restaurant";

/**
 * 地圖服務抽象層。
 *
 * 目前：
 *   - 站內互動地圖：Leaflet + OpenStreetMap（免費、不需要 API Key）
 *   - 外部導航：Google Maps URL（不需要 API Key）
 *
 * 未來若改用 Google Maps JavaScript API，只要新增一個 MapTileProvider
 * 實作，並在 lib/maps/config.ts 切換即可，其他功能不受影響。
 */

export type LatLng = { lat: number; lng: number };

export type MapPlace = {
  name?: string | null;
  address?: string | null;
  latitude?: number | null;
  longitude?: number | null;
};

/** 站內地圖的圖磚來源 */
export interface MapTileProvider {
  id: string;
  /** Leaflet TileLayer URL 模板 */
  tileUrl: string;
  attribution: string;
  maxZoom: number;
}

/** 外部導航服務（目前只有 Google Maps） */
export interface NavigationProvider {
  id: string;
  /** 導航連結：優先使用經緯度，否則使用地址 */
  directionsUrl(place: MapPlace): string | null;
  /** 搜尋連結：在外部地圖中開啟該地點 */
  searchUrl(place: MapPlace): string | null;
}

/** 地圖上的一個標記（與地圖服務無關的資料格式） */
export type MapMarkerData = {
  id: string;
  lat: number;
  lng: number;
  title: string;
  /** 標記顏色（CSS 色碼或變數），代表收藏狀態 */
  color: string;
  /** 標記內的圖示，代表種類（餐廳／景點） */
  kind?: PlaceKind;
};

/** 地圖元件的共同介面：之後改用 Google Maps 時，新元件實作相同的 props 即可 */
export type RestaurantMapProps = {
  markers: MapMarkerData[];
  selectedId?: string | null;
  onSelect?: (id: string | null) => void;
  /** 標記被選取時顯示的彈出內容 */
  renderPopup?: (id: string) => React.ReactNode;
  /** 改變時重新縮放到所有標記（例如篩選條件改變） */
  fitKey?: string;
  /** 顯示「定位我」按鈕 */
  showLocate?: boolean;
  /** 小地圖模式：停用滾輪縮放、隱藏控制項 */
  compact?: boolean;
  className?: string;
};
