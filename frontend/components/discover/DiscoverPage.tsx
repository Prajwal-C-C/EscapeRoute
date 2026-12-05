"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  Compass,
  Droplets,
  Flower2,
  Landmark,
  Mountain,
  Sparkles,
  TentTree,
  Trees,
  Waves,
} from "lucide-react";
import { DestinationCard } from "@/components/discover/DestinationCard";
import { DestinationImage } from "@/components/discover/DestinationImage";
import { destinations, getDestinationsByCategory } from "@/data/destinations";
import { DESTINATION_CATEGORIES, type DestinationCategory } from "@/types/destination";

const categoryVisuals = {
  Waterfalls: {
    icon: Droplets,
    image: "1500530855697-b586d89ba3ee",
    alt: "Water flowing through a green landscape",
  },
  Beaches: {
    icon: Waves,
    image: "1507525428034-b723cf961d3e",
    alt: "A tropical beach beside turquoise water",
  },
  Mountains: {
    icon: Mountain,
    image: "1464822759023-fed622ff2c3b",
    alt: "Mountain peaks under an open sky",
  },
  Adventure: {
    icon: TentTree,
    image: "1519681393784-d120267933ba",
    alt: "A mountain landscape for outdoor adventures",
  },
  Historical: {
    icon: Landmark,
    image: "1477587458883-47145ed94245",
    alt: "Historic architecture in warm evening light",
  },
  "Hill Stations": {
    icon: Mountain,
    image: "1501785888041-af3ef285b470",
    alt: "A mountain lake surrounded by green hills",
  },
  Wildlife: {
    icon: Trees,
    image: "1511497584788-876760111969",
    alt: "Sunlight falling across a green forest",
  },
  Spiritual: {
    icon: Flower2,
    image: "1533587851505-d119e13fa0d7",
    alt: "A peaceful historic riverside setting",
  },
} satisfies Record<
  DestinationCategory,
  { icon: typeof Droplets; image: string; alt: string }
>;

const categoryImageUrl = (photoId: string) =>
  `https://images.unsplash.com/photo-${photoId}?auto=format&fit=crop&w=700&q=80`;

const initialCollectionCount = 8;

export function DiscoverPage() {
  const [selectedCategory, setSelectedCategory] = useState<DestinationCategory | null>(null);
  const [showAllDestinations, setShowAllDestinations] = useState(false);
  const filteredDestinations = useMemo(
    () => getDestinationsByCategory(selectedCategory),
    [selectedCategory],
  );
  const visibleDestinations = showAllDestinations
    ? filteredDestinations
    : filteredDestinations.slice(0, initialCollectionCount);
  const trendingDestinations = destinations.filter((destination) => destination.trending);
  const weekendDestinations = destinations.filter((destination) => destination.weekendGetaway);

  const selectCategory = (category: DestinationCategory | null) => {
    setSelectedCategory(category);
    setShowAllDestinations(false);
    window.setTimeout(() => {
      document.getElementById("curated-destinations")?.scrollIntoView({ behavior: "smooth" });
    }, 0);
  };

  return (
    <div className="bg-white text-slate-900">
      <section className="relative isolate min-h-[560px] overflow-hidden bg-slate-900 sm:min-h-[640px]">
        <DestinationImage
          src="https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=2000&q=85"
          alt="Mountain lake surrounded by dramatic green peaks"
          sizes="100vw"
          priority
          position="absolute"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-slate-950/85 via-slate-900/45 to-slate-900/10" />
        <div className="relative mx-auto flex min-h-[560px] max-w-7xl items-center px-5 py-20 sm:min-h-[640px] sm:px-8 lg:px-12">
          <div className="max-w-3xl text-white">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-4 py-2 text-sm font-semibold text-white backdrop-blur">
              <Sparkles className="h-4 w-4 text-amber-300" aria-hidden="true" />
              Find a place that feels like yours
            </span>
            <h1 className="mt-7 max-w-2xl text-4xl font-extrabold leading-tight tracking-tight sm:text-6xl lg:text-7xl">
              Discover Your Next Adventure.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-slate-200 sm:text-lg sm:leading-8">
              Find beautiful places, unforgettable experiences and your next getaway.
            </p>
            <Link
              href="#categories"
              className="mt-8 inline-flex min-h-12 items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-bold text-white shadow-lg shadow-blue-950/20 transition hover:bg-blue-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              Explore Destinations
              <ArrowDown className="h-4 w-4" aria-hidden="true" />
            </Link>
            <div className="mt-12 flex items-center gap-3 text-sm text-slate-200">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/15">
                <Compass className="h-4 w-4" aria-hidden="true" />
              </span>
              <span>Thoughtful inspiration for your next India escape</span>
            </div>
          </div>
        </div>
      </section>

      <section id="categories" className="scroll-mt-6 bg-slate-50 px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-blue-700">Find your kind of escape</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Explore by Category
              </h2>
            </div>
            <button
              type="button"
              onClick={() => selectCategory(null)}
              className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900"
            >
              View all destinations <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-4 lg:grid-cols-8">
            {DESTINATION_CATEGORIES.map((category) => {
              const { icon: Icon, image, alt } = categoryVisuals[category];
              const isSelected = selectedCategory === category;
              return (
                <button
                  type="button"
                  key={category}
                  aria-pressed={isSelected}
                  onClick={() => selectCategory(category)}
                  className={`group relative h-40 overflow-hidden rounded-2xl text-left ring-offset-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 sm:h-48 ${
                    isSelected ? "ring-4 ring-blue-600" : ""
                  }`}
                >
                  <DestinationImage
                    src={categoryImageUrl(image)}
                    alt={alt}
                    sizes="(max-width: 640px) 50vw, (max-width: 1024px) 25vw, 12vw"
                    position="absolute"
                    className="transition-transform duration-500 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-900/15 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-3 sm:p-4">
                    <span className="mb-2 flex h-8 w-8 items-center justify-center rounded-lg bg-white/20 text-white backdrop-blur">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </span>
                    <span className="text-sm font-bold leading-tight text-white sm:text-base">{category}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <DestinationSection
        eyebrow="Worth the journey"
        title="Trending Destinations"
        description="A few places travelers can't stop talking about."
        destinations={trendingDestinations}
      />

      <section className="bg-[#f1f7f6] px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-teal-800">A little time away goes a long way</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Perfect for Your Weekend
              </h2>
              <p className="mt-3 text-slate-600">
                Easy-to-plan escapes with a suggested stay to help you make the most of a few days.
              </p>
            </div>
            <span className="rounded-full border border-teal-200 bg-white px-4 py-2 text-sm font-semibold text-teal-800">
              {weekendDestinations.length} short getaway ideas
            </span>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {weekendDestinations.slice(0, 6).map((destination) => (
              <DestinationCard key={destination.id} destination={destination} />
            ))}
          </div>
        </div>
      </section>

      <section
        id="curated-destinations"
        className="scroll-mt-4 px-5 py-16 sm:px-8 sm:py-20 lg:px-12"
      >
        <div className="mx-auto max-w-7xl">
          <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-sm font-bold uppercase tracking-[0.16em] text-blue-700">Made for your next story</p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
                Curated Destinations
              </h2>
              <p className="mt-3 text-slate-600">
                From the coast to the hills, find a place worth making time for.
              </p>
            </div>
            <span className="text-sm font-medium text-slate-500">
              {filteredDestinations.length} {selectedCategory ? `${selectedCategory.toLowerCase()} ` : ""}places
            </span>
          </div>
          <div className="mb-6 flex gap-2 overflow-x-auto pb-2" aria-label="Filter destinations by category">
            <button
              type="button"
              aria-pressed={selectedCategory === null}
              onClick={() => setSelectedCategory(null)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                selectedCategory === null
                  ? "bg-blue-700 text-white"
                  : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
              }`}
            >
              All Destinations
            </button>
            {DESTINATION_CATEGORIES.map((category) => (
              <button
                type="button"
                key={category}
                aria-pressed={selectedCategory === category}
                onClick={() => {
                  setSelectedCategory(category);
                  setShowAllDestinations(false);
                }}
                className={`shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition ${
                  selectedCategory === category
                    ? "bg-blue-700 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {category}
              </button>
            ))}
          </div>
          {visibleDestinations.length > 0 ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {visibleDestinations.map((destination) => (
                <DestinationCard key={destination.id} destination={destination} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 px-5 py-16 text-center">
              <Compass className="mx-auto h-10 w-10 text-slate-400" aria-hidden="true" />
              <h3 className="mt-4 text-lg font-bold text-slate-800">No destinations in this category yet</h3>
              <p className="mt-2 text-sm text-slate-500">Choose another category or see every destination.</p>
              <button
                type="button"
                onClick={() => setSelectedCategory(null)}
                className="mt-5 rounded-xl bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Show all destinations
              </button>
            </div>
          )}
          {filteredDestinations.length > initialCollectionCount ? (
            <div className="mt-9 text-center">
              <button
                type="button"
                onClick={() => setShowAllDestinations((current) => !current)}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 transition hover:border-blue-300 hover:bg-blue-50"
              >
                {showAllDestinations ? "Show Less" : "Show More Destinations"}
                <ArrowRight className={`h-4 w-4 transition-transform ${showAllDestinations ? "-rotate-90" : "rotate-90"}`} aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      </section>

      <footer className="border-t border-slate-100 bg-slate-50 px-5 py-10 sm:px-8 lg:px-12">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 text-center sm:flex-row sm:text-left">
          <div>
            <p className="font-bold text-slate-900">Your next story starts somewhere.</p>
            <p className="mt-1 text-sm text-slate-500">Find a destination, then make it your own.</p>
          </div>
          <Link
            href="/create-trip"
            className="inline-flex items-center gap-2 font-semibold text-blue-700 hover:text-blue-900"
          >
            Plan a trip <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </footer>
    </div>
  );
}

function DestinationSection({
  eyebrow,
  title,
  description,
  destinations: sectionDestinations,
}: {
  eyebrow: string;
  title: string;
  description: string;
  destinations: typeof destinations;
}) {
  return (
    <section className="px-5 py-16 sm:px-8 sm:py-20 lg:px-12">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-bold uppercase tracking-[0.16em] text-blue-700">{eyebrow}</p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">{title}</h2>
            <p className="mt-3 text-slate-600">{description}</p>
          </div>
          <Link href="#curated-destinations" className="inline-flex items-center gap-2 text-sm font-semibold text-blue-700 hover:text-blue-900">
            Browse all <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {sectionDestinations.slice(0, 6).map((destination) => (
            <DestinationCard key={destination.id} destination={destination} />
          ))}
        </div>
      </div>
    </section>
  );
}
