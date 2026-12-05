export const DESTINATION_CATEGORIES = [
  "Waterfalls",
  "Beaches",
  "Mountains",
  "Adventure",
  "Historical",
  "Hill Stations",
  "Wildlife",
  "Spiritual",
] as const;

export type DestinationCategory = (typeof DESTINATION_CATEGORIES)[number];

export interface Destination {
  id: string;
  slug: string;
  name: string;
  state: string;
  description: string;
  categories: DestinationCategory[];
  mainImage: string;
  gallery: string[];
  overview: string;
  about: string;
  topAttractions: string[];
  thingsToDo: string[];
  bestTimeToVisit: string;
  recommendedDuration: string;
  travelInformation: {
    nearestAirport: string;
    nearestRailwayStation: string;
    localTransport: string;
  };
  coordinates: {
    lat: number;
    lon: number;
  };
  trending: boolean;
  weekendGetaway: boolean;
}
