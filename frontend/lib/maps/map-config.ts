export const GEOAPIFY_OSM_STYLE = "https://maps.geoapify.com/v1/styles/osm-bright/style.json";

export const DEFAULT_MAP_CENTER: [number, number] = [77.5946, 12.9716];
export const DEFAULT_MAP_ZOOM = 11;
export const MIN_MAP_ZOOM = 3;
export const MAX_MAP_ZOOM = 20;
export const MAP_ATTRIBUTION = "© OpenStreetMap contributors © Geoapify";

export function getGeoapifyMapStyle(apiKey: string) {
  return `${GEOAPIFY_OSM_STYLE}?apiKey=${encodeURIComponent(apiKey)}`;
}
