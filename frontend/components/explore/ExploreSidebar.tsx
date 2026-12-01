"use client";

import { X } from "lucide-react";
import { ExploreSearch } from "./ExploreSearch";
import { PlaceCard } from "./PlaceCard";
import type { ExplorePlace, SearchSuggestion } from "./types";

export const CATEGORY_FILTERS = [
  { id: "attractions", label: "Attractions" },
  { id: "waterfalls", label: "Waterfalls" },
  { id: "restaurants", label: "Restaurants" },
  { id: "hotels", label: "Hotels" },
  { id: "parks", label: "Parks" },
  { id: "museums", label: "Museums" },
  { id: "shopping", label: "Shopping" },
  { id: "fuel", label: "Fuel" },
] as const;

export function ExploreSidebar({
  query,
  suggestions,
  searchLoading,
  searchError,
  category,
  places,
  placesLoading,
  placesError,
  selectedPlaces,
  onQueryChange,
  onSelectSuggestion,
  onCategory,
  onPlaceSelect,
  onTogglePlace,
  onRemovePlace,
}: {
  query: string;
  suggestions: SearchSuggestion[];
  searchLoading: boolean;
  searchError: string;
  category: string;
  places: ExplorePlace[];
  placesLoading: boolean;
  placesError: string;
  selectedPlaces: ExplorePlace[];
  onQueryChange: (value: string) => void;
  onSelectSuggestion: (suggestion: SearchSuggestion) => void;
  onCategory: (category: string) => void;
  onPlaceSelect: (place: ExplorePlace) => void;
  onTogglePlace: (place: ExplorePlace) => void;
  onRemovePlace: (place: ExplorePlace) => void;
}) {
  return (
    <aside className="flex h-full min-h-0 w-full flex-col border-r border-slate-200 bg-white lg:w-[390px] lg:flex-none">
      <div className="border-b border-slate-100 p-4">
        <ExploreSearch
          query={query}
          suggestions={suggestions}
          loading={searchLoading}
          error={searchError}
          onQueryChange={onQueryChange}
          onSelect={onSelectSuggestion}
        />
      </div>
      <div className="border-b border-slate-100 p-4">
        <p className="mb-2 text-xs font-semibold text-slate-700">Nearby categories</p>
        <div className="flex flex-wrap gap-2">
          {CATEGORY_FILTERS.map((filter) => (
            <button
              type="button"
              key={filter.id}
              onClick={() => onCategory(filter.id)}
              className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition ${
                category === filter.id
                  ? "border-blue-600 bg-blue-600 text-white"
                  : "border-slate-200 bg-white text-slate-600 hover:border-slate-300"
              }`}
            >
              {filter.label}
            </button>
          ))}
        </div>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        {selectedPlaces.length > 0 ? (
          <div className="mb-4">
            <p className="mb-2 text-xs font-semibold text-slate-700">Selected places ({selectedPlaces.length})</p>
            <div className="space-y-2">
              {selectedPlaces.map((place) => (
                <div key={place.id} className="flex items-center gap-2 rounded-lg border border-blue-100 bg-blue-50 px-3 py-2">
                  <button type="button" onClick={() => onPlaceSelect(place)} className="min-w-0 flex-1 truncate text-left text-xs font-semibold text-blue-900">
                    {place.name}
                  </button>
                  <button type="button" onClick={() => onRemovePlace(place)} aria-label={`Remove ${place.name}`} className="text-blue-600">
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        ) : null}
        {placesLoading ? <p className="text-sm text-slate-500">Loading nearby places...</p> : null}
        {placesError ? <p className="text-sm text-red-600">{placesError}</p> : null}
        {!placesLoading && !placesError && places.length === 0 ? (
          <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-sm text-slate-500">
            Search a destination or use your location to find nearby places.
          </p>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
          {places.map((place) => (
            <PlaceCard
              key={place.id}
              place={place}
              selected={selectedPlaces.some((item) => item.id === place.id)}
              onSelect={() => onPlaceSelect(place)}
              onToggle={() => onTogglePlace(place)}
            />
          ))}
        </div>
      </div>
    </aside>
  );
}
