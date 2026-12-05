import type { Destination } from "@/types/destination";
import type { Location } from "@/features/maps/types";

export function getExploreDestinationUrl(destination: Destination): string {
  const params = new URLSearchParams({
    destination: destination.name,
    lat: String(destination.coordinates.lat),
    lon: String(destination.coordinates.lon),
  });
  return `/explore?${params.toString()}`;
}

export function saveDestinationForTrip(destination: Destination): void {
  const location: Location = {
    id: destination.id,
    name: destination.name,
    city: destination.name,
    state: destination.state,
    country: "India",
    lat: destination.coordinates.lat,
    lng: destination.coordinates.lon,
  };
  sessionStorage.setItem("toLocation", JSON.stringify(location));
}

export function getCreateTripDestinationUrl(destination: Destination): string {
  return `/create-trip?search=${encodeURIComponent(destination.name)}`;
}
