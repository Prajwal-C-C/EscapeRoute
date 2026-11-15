import type { GeoapifyFeature, GeoapifyResponse, Location } from "../types";

function getLocation(feature: GeoapifyFeature, index: number, fallbackName: string): Location {
  const properties = feature.properties ?? {};
  const coordinates = feature.geometry?.coordinates ?? [];
  const candidates = [
    properties.place_id,
    properties.osm_id,
    `${properties.lat}_${properties.lon}`,
    `result_${index}`,
  ];
  const key = candidates.find((candidate) => candidate !== null && candidate !== undefined);
  const [longitude, latitude] = coordinates;

  return {
    id: key ? String(key) : `fallback_${index}_${Date.now()}`,
    name: properties.formatted || properties.name || fallbackName,
    city: properties.city || properties.town || properties.village || "",
    state: properties.state || "",
    country: properties.country || "",
    lat: latitude ?? null,
    lng: longitude ?? null,
  };
}

export async function searchGeoapifyPlaces(query: string, apiKey?: string): Promise<Location[]> {
  if (query.trim().length < 2) return [];
  if (!apiKey) throw new Error("Geoapify API key is not configured.");

  const response = await fetch(
    `https://api.geoapify.com/v1/geocode/autocomplete?text=${encodeURIComponent(
      query
    )}&limit=10&apiKey=${apiKey}`
  );
  if (!response.ok) throw new Error(`Geoapify place search failed (${response.status}).`);

  const data = (await response.json()) as GeoapifyResponse;
  return (data.features ?? []).map((feature, index) => getLocation(feature, index, query));
}

export async function geocodeGeoapifyPlace(
  locationName: string,
  apiKey?: string
): Promise<{ lat: number | null; lng: number | null }> {
  if (!locationName || !apiKey) return { lat: null, lng: null };

  try {
    const response = await fetch(
      `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(
        locationName
      )}&limit=1&apiKey=${apiKey}`
    );
    if (!response.ok) return { lat: null, lng: null };

    const data = (await response.json()) as GeoapifyResponse;
    const properties = data.features?.[0]?.properties;
    return { lat: properties?.lat || null, lng: properties?.lon || null };
  } catch {
    return { lat: null, lng: null };
  }
}
