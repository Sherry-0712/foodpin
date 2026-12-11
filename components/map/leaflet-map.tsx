"use client";

import "leaflet/dist/leaflet.css";

import L from "leaflet";
import { Crosshair, Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";

import type { PlaceKind } from "@/lib/constants/restaurant";
import { mapConfig } from "@/lib/maps/config";
import { kindIconSvg } from "@/lib/maps/kind-icons";
import type { MapMarkerData, RestaurantMapProps } from "@/lib/maps/types";
import { cn } from "@/lib/utils";

const iconCache = new Map<string, L.DivIcon>();

/**
 * 以 CSS 畫的水滴形標記，不需要 Leaflet 預設的圖片檔。
 * 顏色＝收藏狀態；內部圖示＝種類（刀叉＝餐廳、相機＝景點）。
 */
function markerIcon(color: string, selected: boolean, kind?: PlaceKind): L.DivIcon {
  const key = `${color}-${selected}-${kind ?? "dot"}`;
  const cached = iconCache.get(key);
  if (cached) return cached;
  const size = selected ? 42 : 32;
  const inner = kind ? kindIconSvg(kind) : '<span class="fp-marker-dot"></span>';
  const icon = L.divIcon({
    className: "fp-marker-wrapper",
    html: `<span class="fp-marker${selected ? " is-selected" : ""}" style="--marker-color:${color}">${inner}</span>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size],
    popupAnchor: [0, -size + 4],
  });
  iconCache.set(key, icon);
  return icon;
}

/** 篩選條件改變時，縮放到能看見所有標記 */
function FitBounds({ markers, fitKey }: { markers: MapMarkerData[]; fitKey?: string }) {
  const map = useMap();
  const lastKey = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (lastKey.current === fitKey && lastKey.current !== undefined) return;
    lastKey.current = fitKey ?? "";
    if (markers.length === 0) {
      map.setView([mapConfig.defaultCenter.lat, mapConfig.defaultCenter.lng], mapConfig.defaultZoom);
    } else if (markers.length === 1) {
      map.setView([markers[0].lat, markers[0].lng], 16);
    } else {
      map.fitBounds(L.latLngBounds(markers.map((m) => [m.lat, m.lng])), { padding: [40, 40], maxZoom: 16 });
    }
  }, [map, markers, fitKey]);
  return null;
}

/** 從列表選取餐廳時，平移到對應標記並打開資訊 */
function FlyToSelected({
  markers,
  selectedId,
  markerRefs,
}: {
  markers: MapMarkerData[];
  selectedId?: string | null;
  markerRefs: React.RefObject<Map<string, L.Marker>>;
}) {
  const map = useMap();
  useEffect(() => {
    if (!selectedId) {
      map.closePopup();
      return;
    }
    const m = markers.find((x) => x.id === selectedId);
    if (!m) return;
    const zoom = Math.max(map.getZoom(), 15);
    map.flyTo([m.lat, m.lng], zoom, { duration: 0.5 });
    const timer = setTimeout(() => markerRefs.current?.get(m.id)?.openPopup(), 520);
    return () => clearTimeout(timer);
  }, [map, markers, selectedId, markerRefs]);
  return null;
}

/** 容器尺寸改變時（例如手機切換地圖／列表）重新計算地圖大小 */
function AutoResize() {
  const map = useMap();
  useEffect(() => {
    const el = map.getContainer();
    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(el);
    return () => ro.disconnect();
  }, [map]);
  return null;
}

function LocateButton({ onLocated }: { onLocated: (pos: L.LatLng) => void }) {
  const map = useMap();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function locate() {
    if (!navigator.geolocation) {
      setError("這個瀏覽器不支援定位");
      return;
    }
    setBusy(true);
    setError(null);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        const pos = L.latLng(p.coords.latitude, p.coords.longitude);
        onLocated(pos);
        map.flyTo(pos, 15, { duration: 0.6 });
        setBusy(false);
      },
      () => {
        setBusy(false);
        setError("無法取得位置，請允許定位權限");
        setTimeout(() => setError(null), 3000);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  return (
    <div className="pointer-events-none absolute bottom-6 right-3 z-[500] flex flex-col items-end gap-2">
      {error ? <p className="pointer-events-auto rounded-lg bg-card px-3 py-1.5 text-xs shadow-md">{error}</p> : null}
      <button
        type="button"
        onClick={locate}
        disabled={busy}
        aria-label="定位我的位置"
        className="pointer-events-auto flex size-11 items-center justify-center rounded-full border bg-card text-foreground shadow-md transition active:scale-95"
      >
        {busy ? <Loader2 className="size-5 animate-spin" /> : <Crosshair className="size-5" />}
      </button>
    </div>
  );
}

export default function LeafletMap({
  markers,
  selectedId,
  onSelect,
  renderPopup,
  fitKey,
  showLocate = false,
  compact = false,
  className,
}: RestaurantMapProps) {
  const markerRefs = useRef(new Map<string, L.Marker>());
  const [userPos, setUserPos] = useState<L.LatLng | null>(null);
  const { tiles, defaultCenter, defaultZoom } = mapConfig;

  return (
    <div className={cn("fp-map relative isolate overflow-hidden", className)}>
      <MapContainer
        center={[defaultCenter.lat, defaultCenter.lng]}
        zoom={defaultZoom}
        scrollWheelZoom={!compact}
        zoomControl={!compact}
        attributionControl
        className="size-full"
      >
        <TileLayer url={tiles.tileUrl} attribution={tiles.attribution} maxZoom={tiles.maxZoom} />
        <FitBounds markers={markers} fitKey={fitKey} />
        <AutoResize />
        {onSelect ? <FlyToSelected markers={markers} selectedId={selectedId} markerRefs={markerRefs} /> : null}
        {markers.map((m) => (
          <Marker
            key={m.id}
            position={[m.lat, m.lng]}
            icon={markerIcon(m.color, m.id === selectedId, m.kind)}
            title={m.title}
            alt={m.title}
            zIndexOffset={m.id === selectedId ? 1000 : 0}
            ref={(ref) => {
              if (ref) markerRefs.current.set(m.id, ref);
              else markerRefs.current.delete(m.id);
            }}
            eventHandlers={{
              click: () => onSelect?.(m.id),
              popupclose: () => {
                if (selectedId === m.id) onSelect?.(null);
              },
            }}
          >
            {renderPopup ? (
              <Popup closeButton={false} autoPanPadding={[24, 24]} className="fp-popup">
                {renderPopup(m.id)}
              </Popup>
            ) : null}
          </Marker>
        ))}
        {userPos ? (
          <CircleMarker
            center={userPos}
            radius={8}
            pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#3b82f6", fillOpacity: 1 }}
          />
        ) : null}
        {showLocate ? <LocateButton onLocated={setUserPos} /> : null}
      </MapContainer>
    </div>
  );
}
