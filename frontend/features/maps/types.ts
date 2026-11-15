export interface Location {
  id: string;
  name: string;
  country: string;
  state?: string;
  city?: string;
  lat?: number | null;
  lng?: number | null;
}

export interface GeoapifyFeature {
  geometry?: { coordinates?: number[] };
  properties?: {
    place_id?: string | number | null;
    osm_id?: string | number | null;
    lat?: number | null;
    lon?: number | null;
    formatted?: string;
    name?: string;
    city?: string;
    town?: string;
    village?: string;
    state?: string;
    country?: string;
  };
}

export interface GeoapifyResponse {
  features?: GeoapifyFeature[];
}
