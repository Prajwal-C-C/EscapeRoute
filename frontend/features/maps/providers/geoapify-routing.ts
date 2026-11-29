import type { Location } from "../types";

export type RoutingMode = "car" | "bike" | "bus" | "train";
export type RouteDirection = "one-way" | "round-trip";

export interface RouteEstimate {
  distanceKm: number;
  durationMinutes: number;
}

interface GeoapifyRouteResponse {
  results?: Array<{
    distance?: number;
    distance_units?: string;
    time?: number;
  }>;
}

const GEOAPIFY_ROUTING_MODES: Record<RoutingMode, string> = {
  car: "drive",
  bike: "bicycle",
  bus: "transit",
  train: "transit",
};

function toKilometers(distance: number, units?: string): number {
  const normalizedUnits = units?.toLowerCase() ?? "meters";
  if (normalizedUnits.includes("mile")) return distance * 1.609344;
  if (normalizedUnits === "km" || normalizedUnits.includes("kilometer")) return distance;
  return distance / 1000;
}

export async function getGeoapifyRouteEstimate(
  origin: Location,
  destination: Location,
  mode: RoutingMode,
  direction: RouteDirection,
  apiKey: string | undefined,
  signal?: AbortSignal
): Promise<RouteEstimate> {
  if (!apiKey) throw new Error("Geoapify routing is not configured.");
  if (
    typeof origin.lat !== "number" ||
    typeof origin.lng !== "number" ||
    typeof destination.lat !== "number" ||
    typeof destination.lng !== "number"
  ) {
    throw new Error("Coordinates are required to estimate this route.");
  }

  const waypoints = [
    `${origin.lat},${origin.lng}`,
    `${destination.lat},${destination.lng}`,
  ];
  if (direction === "round-trip") waypoints.push(`${origin.lat},${origin.lng}`);

  const url = new URL("https://api.geoapify.com/v1/routing");
  url.searchParams.set("waypoints", waypoints.join("|"));
  url.searchParams.set("mode", GEOAPIFY_ROUTING_MODES[mode]);
  url.searchParams.set("format", "json");
  url.searchParams.set("units", "metric");
  url.searchParams.set("apiKey", apiKey);

  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Geoapify routing failed (${response.status}).`);

  const data = (await response.json()) as GeoapifyRouteResponse;
  const route = data.results?.[0];
  if (
    !route ||
    typeof route.distance !== "number" ||
    !Number.isFinite(route.distance) ||
    typeof route.time !== "number" ||
    !Number.isFinite(route.time)
  ) {
    throw new Error("Geoapify did not return a usable route estimate.");
  }

  return {
    distanceKm: toKilometers(route.distance, route.distance_units),
    durationMinutes: Math.round(route.time / 60),
  };
}
