"use client";

import { Marker, Popup } from "maplibre-gl";

export interface MarkerHandle {
  marker: Marker;
  popup: Popup;
}

export function createMapMarker(
  map: import("maplibre-gl").Map,
  longitude: number,
  latitude: number,
  name: string,
  selected = false
): MarkerHandle {
  const popup = new Popup({ offset: 18, closeButton: false }).setHTML(
    `<div style="max-width:220px;font-size:12px;font-weight:600;color:#0f172a">${name.replace(/[<>&"]/g, "")}</div>`
  );
  const element = document.createElement("button");
  element.type = "button";
  element.className = "explore-marker";
  element.setAttribute("aria-label", name);
  element.style.cssText = `width:${selected ? 18 : 14}px;height:${selected ? 18 : 14}px;border-radius:9999px;border:3px solid white;background:${selected ? "#2563eb" : "#14b8a6"};box-shadow:0 2px 8px rgba(15,23,42,.35)`;
  const marker = new Marker({ element }).setLngLat([longitude, latitude]).setPopup(popup).addTo(map);
  element.addEventListener("click", () => marker.togglePopup());
  return { marker, popup };
}

export function clearMarkers(markers: Marker[]) {
  markers.forEach((marker) => marker.remove());
}
