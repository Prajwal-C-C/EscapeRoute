export interface SearchSuggestion {
  id: string;
  name: string;
  formatted: string;
  lat: number;
  lon: number;
  category?: string;
}

export interface ExplorePlace {
  id: string;
  name: string;
  address: string;
  lat: number;
  lon: number;
  category: string;
  distance?: number;
}

export interface ExploreRoute {
  geometry: GeoJSON.FeatureCollection | GeoJSON.LineString;
  distance: number;
  duration: number;
  instructions: Array<{ text: string; distance?: number; time?: number }>;
}
