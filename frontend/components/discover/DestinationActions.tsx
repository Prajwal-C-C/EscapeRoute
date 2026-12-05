"use client";

import { useRouter } from "next/navigation";
import { MapPin, Plane } from "lucide-react";
import {
  getCreateTripDestinationUrl,
  getExploreDestinationUrl,
  saveDestinationForTrip,
} from "@/lib/discover/navigation";
import type { Destination } from "@/types/destination";

export function PlanTripButton({
  destination,
  className = "",
}: {
  destination: Destination;
  className?: string;
}) {
  const router = useRouter();

  return (
    <button
      type="button"
      onClick={() => {
        saveDestinationForTrip(destination);
        router.push(getCreateTripDestinationUrl(destination));
      }}
      className={`inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 ${className}`}
    >
      <Plane className="h-4 w-4" aria-hidden="true" />
      Plan a Trip
    </button>
  );
}

export function DestinationActions({ destination }: { destination: Destination }) {
  const router = useRouter();

  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <button
        type="button"
        onClick={() => router.push(getExploreDestinationUrl(destination))}
        className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-800 transition-colors hover:border-blue-200 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
      >
        <MapPin className="h-4 w-4 text-blue-600" aria-hidden="true" />
        Explore on Map
      </button>
      <PlanTripButton destination={destination} className="min-h-12 px-5" />
    </div>
  );
}
