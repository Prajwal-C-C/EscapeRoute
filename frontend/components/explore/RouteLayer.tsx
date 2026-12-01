"use client";

import type { Map, GeoJSONSource } from "maplibre-gl";

export function setRouteLayer(map: Map, geometry: GeoJSON.LineString | GeoJSON.FeatureCollection) {
  const sourceId = "explore-route";
  const lineId = "explore-route-line";
  const existingSource = map.getSource(sourceId);
  if (existingSource) {
    (existingSource as GeoJSONSource).setData(geometry);
  } else {
    map.addSource(sourceId, { type: "geojson", data: geometry });
  }
  if (!map.getLayer(lineId)) {
    map.addLayer({
      id: lineId,
      type: "line",
      source: sourceId,
      layout: { "line-join": "round", "line-cap": "round" },
      paint: { "line-color": "#2563eb", "line-width": 5, "line-opacity": 0.9 },
    });
  }
}

export function clearRouteLayer(map: Map) {
  if (map.getLayer("explore-route-line")) map.removeLayer("explore-route-line");
  if (map.getSource("explore-route")) map.removeSource("explore-route");
}
