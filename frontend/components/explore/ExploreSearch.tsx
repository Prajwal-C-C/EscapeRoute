"use client";

import { LoaderCircle, MapPin, Search } from "lucide-react";
import type { SearchSuggestion } from "./types";

export function ExploreSearch({
  query,
  suggestions,
  loading,
  error,
  onQueryChange,
  onSelect,
}: {
  query: string;
  suggestions: SearchSuggestion[];
  loading: boolean;
  error: string;
  onQueryChange: (value: string) => void;
  onSelect: (suggestion: SearchSuggestion) => void;
}) {
  return (
    <div className="relative">
      <label htmlFor="explore-location-search" className="mb-2 block text-xs font-semibold text-slate-700">Search destination</label>
      <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5">
        <Search className="h-4 w-4 text-slate-400" />
        <input
          id="explore-location-search"
          value={query}
          onChange={(event) => onQueryChange(event.target.value)}
          placeholder="Search a city or landmark"
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-900 outline-none"
        />
        {loading ? <LoaderCircle className="h-4 w-4 animate-spin text-blue-600" /> : null}
      </div>
      {error ? <p className="mt-2 text-xs text-red-600">{error}</p> : null}
      {suggestions.length > 0 ? (
        <div className="absolute z-40 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
          {suggestions.map((suggestion) => (
            <button
              type="button"
              key={suggestion.id}
              onClick={() => onSelect(suggestion)}
              className="flex w-full items-start gap-2 rounded-lg px-3 py-2 text-left hover:bg-slate-50"
            >
              <MapPin className="mt-0.5 h-4 w-4 flex-none text-blue-600" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-semibold text-slate-900">{suggestion.name}</span>
                <span className="block truncate text-xs text-slate-500">{suggestion.formatted}</span>
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
