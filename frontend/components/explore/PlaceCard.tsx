"use client";

import { Check, MapPin } from "lucide-react";
import type { ExplorePlace } from "./types";

export function PlaceCard({
  place,
  selected,
  onSelect,
  onToggle,
}: {
  place: ExplorePlace;
  selected: boolean;
  onSelect: () => void;
  onToggle: () => void;
}) {
  return (
    <article className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
      <button type="button" onClick={onSelect} className="w-full text-left">
        <div className="flex items-start gap-2">
          <MapPin className="mt-0.5 h-4 w-4 flex-none text-teal-600" />
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-slate-900">{place.name}</h3>
            <p className="mt-1 line-clamp-2 text-xs text-slate-500">{place.address}</p>
            <p className="mt-1 text-[11px] font-medium text-slate-400">
              {place.category}
              {typeof place.distance === "number" ? ` · ${Math.round(place.distance)} m` : ""}
            </p>
          </div>
        </div>
      </button>
      <button
        type="button"
        onClick={onToggle}
        className={`mt-3 flex w-full items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition ${
          selected ? "bg-blue-50 text-blue-700" : "bg-slate-900 text-white hover:bg-slate-800"
        }`}
      >
        {selected ? <Check className="h-3.5 w-3.5" /> : null}
        {selected ? "Selected" : "Add place"}
      </button>
    </article>
  );
}
