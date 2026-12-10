import type { LatLng, MapPlace, NavigationProvider } from "./types";

/** 經緯度是否有效（排除 null、NaN、超出範圍、以及常見的 0,0 預設值） */
export function getValidLatLng(place: MapPlace): LatLng | null {
  const { latitude: lat, longitude: lng } = place;
  if (lat == null || lng == null) return null;
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) return null;
  if (lat === 0 && lng === 0) return null;
  return { lat, lng };
}

function addressQuery(place: MapPlace): string | null {
  const address = place.address?.trim();
  const name = place.name?.trim();
  if (address && name && !address.includes(name)) return `${name} ${address}`;
  return address || name || null;
}

const GOOGLE_MAPS_BASE = "https://www.google.com/maps";

/**
 * Google Maps URL（官方 Maps URLs 規格，不需要 API Key）
 * https://developers.google.com/maps/documentation/urls/get-started
 */
export const googleMapsNavigation: NavigationProvider = {
  id: "google-maps-url",

  directionsUrl(place) {
    const coords = getValidLatLng(place);
    const destination = coords
      ? `${coords.lat},${coords.lng}`
      : addressQuery(place);
    if (!destination) return null;
    const params = new URLSearchParams({ api: "1", destination });
    return `${GOOGLE_MAPS_BASE}/dir/?${params.toString()}`;
  },

  searchUrl(place) {
    const coords = getValidLatLng(place);
    const query = coords ? `${coords.lat},${coords.lng}` : addressQuery(place);
    if (!query) return null;
    const params = new URLSearchParams({ api: "1", query });
    return `${GOOGLE_MAPS_BASE}/search/?${params.toString()}`;
  },
};
