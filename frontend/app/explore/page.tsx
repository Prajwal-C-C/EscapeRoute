"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Crosshair, LoaderCircle, Navigation } from "lucide-react";
import { DEFAULT_MAP_CENTER, DEFAULT_MAP_ZOOM, getGeoapifyMapStyle } from "@/lib/maps/map-config";
import { ExploreSidebar } from "@/components/explore/ExploreSidebar";
import type { ExplorePlace, ExploreRoute, SearchSuggestion } from "@/components/explore/types";

const ExploreMap = dynamic(
  () => import("@/components/explore/ExploreMap").then((module) => module.ExploreMap),
  { ssr: false }
);

type DirectionPoint = { lat: number; lon: number; name: string } | null;

export default function ExplorePage() {
  const router = useRouter();
  const publicApiKey = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY || "";
  const [center, setCenter] = useState<[number, number]>(DEFAULT_MAP_CENTER);
  const [zoom, setZoom] = useState(DEFAULT_MAP_ZOOM);
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [category, setCategory] = useState("attractions");
  const [places, setPlaces] = useState<ExplorePlace[]>([]);
  const [placesLoading, setPlacesLoading] = useState(false);
  const [placesError, setPlacesError] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<{ name: string; lon: number; lat: number } | null>(null);
  const [selectedPlaceId, setSelectedPlaceId] = useState<string | null>(null);
  const [selectedPlaces, setSelectedPlaces] = useState<ExplorePlace[]>([]);
  const [currentLocation, setCurrentLocation] = useState<[number, number] | null>(null);
  const [locationError, setLocationError] = useState("");
  const [startPoint, setStartPoint] = useState<DirectionPoint>(null);
  const [endPoint, setEndPoint] = useState<DirectionPoint>(null);
  const [travelMode, setTravelMode] = useState("drive");
  const [route, setRoute] = useState<ExploreRoute | null>(null);
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeError, setRouteError] = useState("");
  const searchAbortRef = useRef<AbortController | null>(null);
  const placesAbortRef = useRef<AbortController | null>(null);

  const styleUrl = useMemo(() => getGeoapifyMapStyle(publicApiKey), [publicApiKey]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const name = params.get("destination");
    const latitude = Number(params.get("lat"));
    const longitude = Number(params.get("lon"));
    if (
      !name ||
      !params.has("lat") ||
      !params.has("lon") ||
      !Number.isFinite(latitude) ||
      !Number.isFinite(longitude) ||
      latitude < -90 ||
      latitude > 90 ||
      longitude < -180 ||
      longitude > 180
    ) {
      return;
    }

    queueMicrotask(() => {
      setQuery(name);
      setSelectedLocation({ name, lat: latitude, lon: longitude });
      setCenter([longitude, latitude]);
      setZoom(12);
    });
  }, []);

  useEffect(() => {
    const trimmed = query.trim();
    searchAbortRef.current?.abort();
    if (trimmed.length < 2) {
      queueMicrotask(() => {
        setSuggestions([]);
        setSearchLoading(false);
        setSearchError("");
      });
      return;
    }
    const controller = new AbortController();
    searchAbortRef.current = controller;
    const timeout = window.setTimeout(async () => {
      setSearchLoading(true);
      setSearchError("");
      try {
        const response = await fetch(`/api/explore/search?q=${encodeURIComponent(trimmed)}&limit=8`, { signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Location search is unavailable.");
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
      } catch (error) {
        if (controller.signal.aborted) return;
        setSuggestions([]);
        setSearchError(error instanceof Error ? error.message : "Location search is unavailable.");
      } finally {
        if (!controller.signal.aborted) setSearchLoading(false);
      }
    }, 350);
    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [query]);

  useEffect(() => {
    if (!selectedLocation) return;
    placesAbortRef.current?.abort();
    const controller = new AbortController();
    placesAbortRef.current = controller;
    queueMicrotask(() => {
      setPlacesLoading(true);
      setPlacesError("");
    });
    fetch(`/api/explore/places?lat=${selectedLocation.lat}&lon=${selectedLocation.lon}&categories=${encodeURIComponent(category)}&radius=5000&limit=20`, { signal: controller.signal })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "Nearby places are unavailable.");
        setPlaces(Array.isArray(data.places) ? data.places : []);
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setPlaces([]);
        setPlacesError(error instanceof Error ? error.message : "Nearby places are unavailable.");
      })
      .finally(() => {
        if (!controller.signal.aborted) setPlacesLoading(false);
      });
    return () => controller.abort();
  }, [selectedLocation, category]);

  const selectSuggestion = (suggestion: SearchSuggestion) => {
    setQuery(suggestion.name);
    setSuggestions([]);
    setSelectedLocation({ name: suggestion.name, lat: suggestion.lat, lon: suggestion.lon });
    setCenter([suggestion.lon, suggestion.lat]);
    setZoom(13);
  };

  const selectPlace = (place: ExplorePlace) => {
    setSelectedPlaceId(place.id);
    setSelectedLocation({ name: place.name, lat: place.lat, lon: place.lon });
    setCenter([place.lon, place.lat]);
    setZoom(15);
  };

  const togglePlace = (place: ExplorePlace) => {
    setSelectedPlaces((current) => current.some((item) => item.id === place.id)
      ? current.filter((item) => item.id !== place.id)
      : [...current, place]);
  };

  const removePlace = (place: ExplorePlace) => {
    setSelectedPlaces((current) => current.filter((item) => item.id !== place.id));
  };

  const useCurrentLocation = () => {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError("Geolocation is not supported by this browser.");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const lat = position.coords.latitude;
        const lon = position.coords.longitude;
        setCurrentLocation([lon, lat]);
        setCenter([lon, lat]);
        setZoom(14);
        try {
          const response = await fetch(`/api/explore/reverse-geocode?lat=${lat}&lon=${lon}`);
          const data = await response.json();
          if (response.ok) setSelectedLocation({ name: data.name || "Current location", lat, lon });
        } catch {
          setSelectedLocation({ name: "Current location", lat, lon });
        }
      },
      (error) => {
        setLocationError(error.code === error.PERMISSION_DENIED
          ? "Location permission was denied. You can still search manually."
          : "Your current location could not be retrieved.");
      },
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 300_000 }
    );
  };

  const handleMapClick = async (lon: number, lat: number) => {
    setSelectedLocation({ name: "Selected location", lat, lon });
    try {
      const response = await fetch(`/api/explore/reverse-geocode?lat=${lat}&lon=${lon}`);
      const data = await response.json();
      if (response.ok) setSelectedLocation({ name: data.name || data.formatted || "Selected location", lat, lon });
    } catch {
      // Keep the selected coordinates available even if reverse geocoding fails.
    }
  };

  const calculateRoute = async () => {
    if (!startPoint || !endPoint) {
      setRouteError("Choose both a starting location and a destination.");
      return;
    }
    setRouteLoading(true);
    setRouteError("");
    try {
      const response = await fetch(`/api/explore/route?startLat=${startPoint.lat}&startLon=${startPoint.lon}&endLat=${endPoint.lat}&endLon=${endPoint.lon}&mode=${travelMode}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Route calculation failed.");
      setRoute(data as ExploreRoute);
    } catch (error) {
      setRoute(null);
      setRouteError(error instanceof Error ? error.message : "Route calculation failed.");
    } finally {
      setRouteLoading(false);
    }
  };

  const addToTrip = () => {
    if (selectedPlaces.length === 0) return;
    const first = selectedPlaces[0];
    sessionStorage.setItem("exploreSelectedPlaces", JSON.stringify(selectedPlaces));
    sessionStorage.setItem("toLocation", JSON.stringify({
      id: first.id,
      name: first.name,
      city: first.name,
      state: "",
      country: "",
      lat: first.lat,
      lng: first.lon,
    }));
    router.push("/create-trip");
  };

  return (
    <main className="flex h-full min-h-0 flex-col bg-slate-50 lg:flex-row">
      <ExploreSidebar
        query={query}
        suggestions={suggestions}
        searchLoading={searchLoading}
        searchError={searchError}
        category={category}
        places={places}
        placesLoading={placesLoading}
        placesError={placesError}
        selectedPlaces={selectedPlaces}
        onQueryChange={setQuery}
        onSelectSuggestion={selectSuggestion}
        onCategory={setCategory}
        onPlaceSelect={selectPlace}
        onTogglePlace={togglePlace}
        onRemovePlace={removePlace}
      />
      <section className="relative min-h-[520px] flex-1 lg:min-h-0">
        <ExploreMap
          center={center}
          zoom={zoom}
          styleUrl={styleUrl}
          currentLocation={currentLocation}
          selectedLocation={selectedLocation}
          places={places}
          selectedPlaceId={selectedPlaceId}
          route={route}
          onMapClick={handleMapClick}
        />
        <div className="absolute left-3 right-3 top-3 z-20 rounded-xl border border-slate-200 bg-white p-3 shadow-xl md:left-auto md:w-[420px]">
          <div className="flex items-center gap-2">
            <button type="button" onClick={useCurrentLocation} className="flex h-9 items-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50">
              <Crosshair className="h-4 w-4" /> Current location
            </button>
            <select value={travelMode} onChange={(event) => setTravelMode(event.target.value)} className="h-9 rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700" aria-label="Travel mode">
              <option value="drive">Driving</option>
              <option value="walk">Walking</option>
              <option value="bicycle">Cycling</option>
            </select>
          </div>
          {locationError ? <p className="mt-2 text-xs text-red-600">{locationError}</p> : null}
          <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_1fr_auto]">
            <button type="button" onClick={() => selectedLocation && setStartPoint({ lat: selectedLocation.lat, lon: selectedLocation.lon, name: selectedLocation.name })} className="truncate rounded-lg border border-slate-200 px-3 py-2 text-left text-xs text-slate-600">
              Start: {startPoint?.name || "Use selected location"}
            </button>
            <button type="button" onClick={() => selectedLocation && setEndPoint({ lat: selectedLocation.lat, lon: selectedLocation.lon, name: selectedLocation.name })} className="truncate rounded-lg border border-slate-200 px-3 py-2 text-left text-xs text-slate-600">
              End: {endPoint?.name || "Use selected location"}
            </button>
            <button type="button" onClick={calculateRoute} disabled={routeLoading} className="flex items-center justify-center rounded-lg bg-blue-600 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60">
              {routeLoading ? <LoaderCircle className="h-4 w-4 animate-spin" /> : <Navigation className="h-4 w-4" />}
            </button>
          </div>
          {routeError ? <p className="mt-2 text-xs text-red-600">{routeError}</p> : null}
          {route ? (
            <>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-600">
                <span>{(route.distance / 1000).toFixed(1)} km</span>
                <span>{Math.round(route.duration / 60)} min</span>
                {route.instructions.length > 0 ? <span>{route.instructions.length} steps</span> : null}
              </div>
              {route.instructions.length > 0 ? (
                <details className="mt-2 max-h-32 overflow-y-auto border-t border-slate-100 pt-2">
                  <summary className="cursor-pointer text-xs font-semibold text-slate-700">Route instructions</summary>
                  <ol className="mt-2 space-y-1.5">
                    {route.instructions.map((instruction, index) => (
                      <li key={`${instruction.text}-${index}`} className="text-xs text-slate-600">
                        {index + 1}. {instruction.text}
                      </li>
                    ))}
                  </ol>
                </details>
              ) : null}
            </>
          ) : null}
        </div>
        {selectedPlaces.length > 0 ? (
          <button type="button" onClick={addToTrip} className="absolute bottom-5 right-5 z-20 flex items-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white shadow-xl hover:bg-slate-800">
            Add {selectedPlaces.length} to Trip <ArrowRight className="h-4 w-4" />
          </button>
        ) : null}
      </section>
    </main>
  );
}
