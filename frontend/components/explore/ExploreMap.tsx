"use client";

import { useEffect, useRef } from "react";
import {
  Map,
  NavigationControl,
  Marker,
  setWorkerUrl,
  type MapMouseEvent,
} from "maplibre-gl";
import { clearMarkers, createMapMarker } from "./MapMarkers";
import { clearRouteLayer, setRouteLayer } from "./RouteLayer";
import type { ExplorePlace, ExploreRoute } from "./types";

const MAPLIBRE_WORKER_URL = new URL(
  "../../node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
  import.meta.url
).toString();

export interface ExploreMapProps {
  center: [number, number];
  zoom: number;
  styleUrl: string;
  currentLocation: [number, number] | null;
  selectedLocation: { name: string; lon: number; lat: number } | null;
  places: ExplorePlace[];
  selectedPlaceId: string | null;
  route: ExploreRoute | null;
  onMapClick: (lon: number, lat: number) => void;
}

export function ExploreMap({
  center,
  zoom,
  styleUrl,
  currentLocation,
  selectedLocation,
  places,
  selectedPlaceId,
  route,
  onMapClick,
}: ExploreMapProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<Map | null>(null);
  const markersRef = useRef<Marker[]>([]);
  const currentMarkerRef = useRef<Marker | null>(null);
  const selectedMarkerRef = useRef<Marker | null>(null);
  const onMapClickRef = useRef(onMapClick);
  const initialCenterRef = useRef<[number, number]>(center);
  const initialZoomRef = useRef(zoom);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
  }, [onMapClick]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    setWorkerUrl(MAPLIBRE_WORKER_URL);
    const map = new Map({
      container: containerRef.current,
      style: styleUrl,
      center: initialCenterRef.current,
      zoom: initialZoomRef.current,
      minZoom: 3,
      maxZoom: 20,
      attributionControl: { customAttribution: "© OpenStreetMap contributors © Geoapify" },
    });
    map.addControl(new NavigationControl({ visualizePitch: true }), "top-right");
    const clickHandler = (event: MapMouseEvent) => onMapClickRef.current(event.lngLat.lng, event.lngLat.lat);
    map.on("click", clickHandler);
    mapRef.current = map;
    return () => {
      map.off("click", clickHandler);
      clearMarkers(markersRef.current);
      currentMarkerRef.current?.remove();
      selectedMarkerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, [styleUrl]);

  useEffect(() => {
    const map = mapRef.current;
    if (map) map.flyTo({ center, zoom, duration: 900 });
  }, [center, zoom]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    clearMarkers(markersRef.current);
    markersRef.current = places.map((place) =>
      createMapMarker(map, place.lon, place.lat, place.name, place.id === selectedPlaceId).marker
    );
  }, [places, selectedPlaceId]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    currentMarkerRef.current?.remove();
    if (currentLocation) {
      const element = document.createElement("div");
      element.style.cssText = "width:16px;height:16px;border-radius:9999px;border:3px solid white;background:#ef4444;box-shadow:0 2px 8px rgba(15,23,42,.4)";
      currentMarkerRef.current = new Marker({ element }).setLngLat(currentLocation).addTo(map);
    }
  }, [currentLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    selectedMarkerRef.current?.remove();
    if (selectedLocation) {
      const handle = createMapMarker(map, selectedLocation.lon, selectedLocation.lat, selectedLocation.name, true);
      selectedMarkerRef.current = handle.marker;
      handle.marker.togglePopup();
    }
  }, [selectedLocation]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!route) {
      clearRouteLayer(map);
      return;
    }
    const update = () => {
      setRouteLayer(map, route.geometry);
      if (route.geometry.type === "LineString") {
        const coordinates = route.geometry.coordinates as [number, number][];
        if (coordinates.length) {
          const lngs = coordinates.map((point) => point[0]);
          const lats = coordinates.map((point) => point[1]);
          map.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 50, duration: 900 });
        }
      }
    };
    if (map.isStyleLoaded()) update();
    else map.once("load", update);
  }, [route]);

  return <div ref={containerRef} className="h-full min-h-[520px] w-full" aria-label="Interactive explore map" />;
}
