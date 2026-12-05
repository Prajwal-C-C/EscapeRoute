import Link from "next/link";
import { Clock3, MapPin } from "lucide-react";
import { DestinationImage } from "@/components/discover/DestinationImage";
import { PlanTripButton } from "@/components/discover/DestinationActions";
import type { Destination } from "@/types/destination";

export function DestinationCard({ destination }: { destination: Destination }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-xl">
      <Link
        href={`/discover/${destination.slug}`}
        className="relative block"
        aria-label={`Explore ${destination.name} in ${destination.state}`}
      >
        <DestinationImage
          src={destination.mainImage}
          alt={`${destination.name}, ${destination.state}`}
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
          className="h-56 w-full"
        />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-slate-800 shadow-sm">
          {destination.categories[0]}
        </span>
      </Link>

      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold tracking-tight text-slate-900">
              <Link href={`/discover/${destination.slug}`} className="hover:text-blue-700">
                {destination.name}
              </Link>
            </h3>
            <p className="mt-1 flex items-center gap-1 text-sm text-slate-500">
              <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
              {destination.state}, India
            </p>
          </div>
        </div>
        <p className="mt-4 flex-1 text-sm leading-6 text-slate-600">{destination.description}</p>
        <p className="mt-3 flex items-center gap-1.5 text-sm font-medium text-slate-500">
          <Clock3 className="h-4 w-4" aria-hidden="true" />
          {destination.recommendedDuration}
        </p>
        <div className="mt-5 flex flex-wrap gap-2" aria-label="Destination categories">
          {destination.categories.slice(0, 2).map((category) => (
            <span
              key={category}
              className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600"
            >
              {category}
            </span>
          ))}
        </div>
        <div className="mt-5 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4">
          <Link
            href={`/discover/${destination.slug}`}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-slate-200 px-3 text-center text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-50"
          >
            Explore Details
          </Link>
          <PlanTripButton destination={destination} className="min-h-10 px-2 text-xs sm:text-sm" />
        </div>
      </div>
    </article>
  );
}
