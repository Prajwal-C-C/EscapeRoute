"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useSession } from "next-auth/react";
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  CalendarDays,
  CheckCircle2,
  ChevronRight,
  Clock3,
  Compass,
  Plane,
  Plus,
  Route,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import {
  getDashboardTripCounts,
  getIncompleteTrips,
  getTripDateKey,
  getUpcomingTrips,
  normalizeTripStatus,
  type DashboardTrip as Trip,
} from "../../features/trips/dashboard";

interface FeaturedDestination {
  name: string;
  country: string;
  description: string;
  image: string;
}

const FEATURED_DESTINATIONS: FeaturedDestination[] = [
  {
    name: "Santorini",
    country: "Greece",
    description: "Whitewashed villages and views across the Aegean.",
    image: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=700&h=500&fit=crop&auto=format",
  },
  {
    name: "Kyoto",
    country: "Japan",
    description: "Historic temples, gardens, and traditional streets.",
    image: "https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=700&h=500&fit=crop&auto=format",
  },
  {
    name: "Bali",
    country: "Indonesia",
    description: "Lush landscapes, coastline, and island culture.",
    image: "https://images.unsplash.com/photo-1543783207-ec64e4d95325?w=700&h=500&fit=crop&auto=format",
  },
];

const TRIP_IMAGE_BY_DESTINATION: Record<string, string> = {
  santorini: FEATURED_DESTINATIONS[0].image,
  kyoto: FEATURED_DESTINATIONS[1].image,
  bali: FEATURED_DESTINATIONS[2].image,
  tokyo: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=700&h=500&fit=crop&auto=format",
  paris: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=700&h=500&fit=crop&auto=format",
  maldives: "https://images.unsplash.com/photo-1555993539-1732b0258235?w=700&h=500&fit=crop&auto=format",
};

const TRAVEL_MODE_LABELS: Record<string, string> = {
  bike: "Bike",
  bus: "Bus",
  car: "Car",
  cycle: "Bike",
  flight: "Flight",
  plane: "Flight",
  train: "Train",
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

async function responseErrorMessage(response: Response, fallback: string): Promise<string> {
  if (response.status === 401) {
    return "Your sign-in session expired. Sign in again to load your dashboard.";
  }
  const body: unknown = await response.json().catch(() => null);
  return isRecord(body) && typeof body.error === "string" ? body.error : fallback;
}

function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTripDate(value: string | null): string | null {
  const key = getTripDateKey(value);
  if (!key) return null;
  const [year, month, day] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function tripDuration(trip: Trip): number | null {
  if (typeof trip.trip_days === "number" && trip.trip_days > 0) return trip.trip_days;
  const start = getTripDateKey(trip.start_date);
  const end = getTripDateKey(trip.end_date);
  if (!start || !end || end < start) return null;
  const startTime = Date.parse(`${start}T00:00:00Z`);
  const endTime = Date.parse(`${end}T00:00:00Z`);
  return Math.floor((endTime - startTime) / 86_400_000) + 1;
}

function displayStatus(status: string | null): string {
  const value = status?.trim().replace(/[-_]+/g, " ");
  if (!value) return "Saved";
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function statusStyle(status: string | null): string {
  const value = normalizeTripStatus(status);
  if (value === "completed") return "bg-slate-100 text-slate-700";
  if (value === "cancelled" || value === "canceled") return "bg-rose-50 text-rose-700";
  if (value === "confirmed") return "bg-[#eaf7f5] text-[#147e7d]";
  return "bg-[#edf2f8] text-[#1e355c]";
}

function travelModeLabel(mode: string | null): string {
  if (!mode?.trim()) return "Not specified";
  const normalized = mode.trim().toLowerCase();
  return TRAVEL_MODE_LABELS[normalized] ??
    normalized.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function imageForTrip(destination: string | null): string | null {
  if (!destination) return null;
  const normalized = destination.toLowerCase();
  const match = Object.entries(TRIP_IMAGE_BY_DESTINATION).find(([name]) =>
    normalized.includes(name)
  );
  return match?.[1] ?? null;
}

function relativeCreatedDate(value: string | null): string | null {
  if (!value) return null;
  const timestamp = new Date(value).getTime();
  if (Number.isNaN(timestamp)) return null;
  const days = Math.max(0, Math.floor((Date.now() - timestamp) / 86_400_000));
  if (days === 0) return "Created today";
  if (days === 1) return "Created yesterday";
  if (days < 30) return `Created ${days} days ago`;
  const months = Math.floor(days / 30);
  if (months < 12) return `Created ${months} month${months === 1 ? "" : "s"} ago`;
  const years = Math.floor(months / 12);
  return `Created ${years} year${years === 1 ? "" : "s"} ago`;
}

function getGreeting(date: Date): string {
  const hour = date.getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function SectionHeading({
  id,
  title,
  description,
  action,
}: {
  id?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="text-lg font-bold tracking-tight text-[#1e355c] sm:text-xl" id={id}>{title}</h2>
        {description && <p className="mt-1 text-sm text-slate-500">{description}</p>}
      </div>
      {action}
    </div>
  );
}

function TripImage({
  destination,
  sizes,
}: {
  destination: string | null;
  sizes: string;
}) {
  const image = imageForTrip(destination);
  if (!image) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#1e355c] via-[#245d70] to-[#148f88]">
        <Compass aria-hidden="true" className="h-10 w-10 text-white/80" />
      </div>
    );
  }
  return <DestinationImage alt={destination || "Trip destination"} sizes={sizes} src={image} />;
}

function DestinationImage({
  src,
  alt,
  sizes,
}: {
  src: string;
  alt: string;
  sizes: string;
}) {
  const [hasError, setHasError] = useState(false);
  if (hasError) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#1e355c] via-[#245d70] to-[#148f88]">
        <Compass aria-hidden="true" className="h-10 w-10 text-white/80" />
      </div>
    );
  }
  return (
    <Image
      alt={alt}
      className="object-cover"
      fill
      onError={() => setHasError(true)}
      sizes={sizes}
      src={src}
      unoptimized
    />
  );
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
}: {
  label: string;
  value: number;
  description: string;
  icon: LucideIcon;
}) {
  return (
    <article className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-5">
      <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-[#edf8f6] text-[#148f88]">
        <Icon aria-hidden="true" className="h-5 w-5" />
      </div>
      <p className="text-2xl font-extrabold tracking-tight text-[#1e355c] sm:text-3xl">{value}</p>
      <h3 className="mt-1 text-sm font-semibold text-slate-700">{label}</h3>
      <p className="mt-1 text-xs text-slate-500">{description}</p>
    </article>
  );
}

function DashboardLoadingSkeleton() {
  return (
    <div aria-label="Loading travel overview" className="grid gap-4 sm:grid-cols-3">
      {Array.from({ length: 3 }, (_, index) => (
        <div
          aria-hidden="true"
          className="h-32 animate-pulse rounded-2xl border border-slate-100 bg-white p-5"
          key={index}
        >
          <div className="h-9 w-9 rounded-xl bg-slate-100" />
          <div className="mt-4 h-6 w-14 rounded bg-slate-100" />
          <div className="mt-2 h-3 w-24 rounded bg-slate-100" />
        </div>
      ))}
    </div>
  );
}

function UpcomingTripCard({ trip }: { trip: Trip }) {
  const destination = trip.destination_name?.trim() || "Destination not set";
  const startDate = formatTripDate(trip.start_date);
  const endDate = formatTripDate(trip.end_date);
  const duration = tripDuration(trip);

  return (
    <article className="group w-[min(84vw,340px)] shrink-0 snap-start overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:w-[360px]">
      <Link
        aria-label={`View itinerary for ${destination}`}
        className="block"
        href={`/itinerary/${encodeURIComponent(trip.id)}`}
      >
        <div className="relative h-40 overflow-hidden bg-slate-100">
          <TripImage destination={trip.destination_name} sizes="360px" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#10233f]/80 via-[#10233f]/10 to-transparent" />
          <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyle(trip.status)}`}>
            {displayStatus(trip.status)}
          </span>
          <h3 className="absolute bottom-4 left-4 right-4 line-clamp-2 text-lg font-bold text-white">
            {destination}
          </h3>
        </div>
      </Link>
      <div className="p-4">
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <CalendarDays aria-hidden="true" className="h-3.5 w-3.5 text-[#148f88]" />
            {startDate ?? "Dates not set"}
            {endDate && endDate !== startDate ? ` – ${endDate}` : ""}
          </span>
          {duration !== null && (
            <span className="inline-flex items-center gap-1.5">
              <Clock3 aria-hidden="true" className="h-3.5 w-3.5 text-[#148f88]" />
              {duration} day{duration === 1 ? "" : "s"}
            </span>
          )}
        </div>
        <div className="mt-2 flex items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-500">
            <Plane aria-hidden="true" className="h-3.5 w-3.5 text-[#27788e]" />
            {travelModeLabel(trip.travel_mode)}
          </span>
          <Link
            className="inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs font-semibold text-[#1e355c] transition hover:bg-[#edf8f6] hover:text-[#147e7d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88]"
            href={`/itinerary/${encodeURIComponent(trip.id)}`}
          >
            View Itinerary <ArrowRight aria-hidden="true" className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}

function ContinuePlanningCard({ trip }: { trip: Trip }) {
  const destination = trip.destination_name?.trim() || "Destination not set";
  const origin = trip.origin_name?.trim() || "Origin not set";
  const createdLabel = relativeCreatedDate(trip.created_at);

  return (
    <article className="flex flex-col gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-5">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="truncate font-bold text-[#1e355c]">{destination}</h3>
          <span className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${statusStyle(trip.status)}`}>
            {displayStatus(trip.status)}
          </span>
        </div>
        <p className="mt-1 flex flex-wrap items-center gap-1.5 text-sm text-slate-600">
          <span className="max-w-[13rem] truncate">{origin}</span>
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#148f88]" />
          <span className="max-w-[13rem] truncate">{destination}</span>
        </p>
        {createdLabel && <p className="mt-1.5 text-xs text-slate-500">{createdLabel}</p>}
      </div>
      <Link
        className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#d3e6e5] px-4 text-sm font-semibold text-[#1e355c] transition hover:bg-[#edf8f6] hover:text-[#147e7d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88]"
        href={`/itinerary/${encodeURIComponent(trip.id)}`}
      >
        Continue Planning <ArrowRight aria-hidden="true" className="h-4 w-4" />
      </Link>
    </article>
  );
}

export default function DashboardContent() {
  const { data: session } = useSession();
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [dashboardError, setDashboardError] = useState("");
  const [greeting, setGreeting] = useState("Welcome");

  const userName =
    session?.user?.name?.trim() ||
    session?.user?.username?.trim() ||
    "Traveler";

  const fetchTrips = useCallback(async () => {
    setIsLoading(true);
    setDashboardError("");
    try {
      const response = await fetch("/api/trips", { cache: "no-store" });
      if (!response.ok) {
        throw new Error(await responseErrorMessage(response, "Could not load your trips."));
      }

      const data: unknown = await response.json();
      if (!Array.isArray(data)) throw new Error("The trips response was not in the expected format.");
      setTrips(data as Trip[]);
    } catch (error) {
      console.error("Dashboard trip loading failed:", error);
      setTrips(null);
      setDashboardError(
        error instanceof Error ? error.message : "Could not load your trips."
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      setGreeting(getGreeting(new Date()));
    }, 0);
    return () => window.clearTimeout(timerId);
  }, []);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      void fetchTrips();
    }, 0);
    return () => window.clearTimeout(timerId);
  }, [fetchTrips]);

  const today = localDateKey();
  const upcomingTrips = useMemo(() => {
    if (!trips) return [];
    return getUpcomingTrips(trips, today);
  }, [today, trips]);

  const incompleteTrips = useMemo(() => {
    if (!trips) return [];
    return getIncompleteTrips(trips);
  }, [trips]);

  const counts = trips ? getDashboardTripCounts(trips) : null;
  const hasTrips = Boolean(trips?.length);
  const welcomeMessage = isLoading
    ? "Your travel plans are on their way."
    : dashboardError
      ? "We couldn't load your trips right now. You can try again or start planning a new adventure."
    : hasTrips
      ? "Your journeys, plans, and next destinations — all in one place."
      : "A new adventure is waiting. Choose a destination and make it yours.";

  return (
    <main className="mx-auto w-full max-w-7xl space-y-7 px-4 py-5 sm:space-y-8 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
      <section className="relative isolate flex min-h-[220px] items-center overflow-hidden rounded-3xl bg-[#1e355c] px-5 py-6 text-white shadow-sm sm:min-h-[230px] sm:px-8 sm:py-8 lg:px-10">
        <Image
          alt=""
          className="object-cover object-center -z-10"
          fill
          priority
          sizes="(max-width: 1280px) 100vw, 1280px"
          src="https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1600&h=650&fit=crop&auto=format"
          unoptimized
        />
        <div className="absolute inset-0 z-0 bg-gradient-to-r from-[#10233f]/95 via-[#153f5d]/75 to-[#148f88]/35" />
        <div className="relative z-10 max-w-2xl">
          <p className="mb-2 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold text-white/90 backdrop-blur-sm">
            <Compass aria-hidden="true" className="h-3.5 w-3.5 text-[#8ce0d4]" />
            YOUR TRAVEL DASHBOARD
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-4xl">
            {greeting}, {userName}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-white/85 sm:text-base">
            {welcomeMessage}
          </p>
          <Link
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-[#1e355c] shadow-sm transition hover:bg-[#edf8f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#1e355c]"
            href="/create-trip"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Create New Trip
          </Link>
        </div>
      </section>

      {dashboardError && (
        <div
          className="flex flex-col gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 sm:flex-row sm:items-center sm:justify-between"
          role="alert"
        >
          <p>{dashboardError}</p>
          <button
            className="shrink-0 rounded-lg px-2 py-1 font-semibold text-[#1e355c] underline underline-offset-2 hover:text-[#147e7d]"
            onClick={() => void fetchTrips()}
            type="button"
          >
            Try again
          </button>
        </div>
      )}

      {(isLoading || hasTrips) && (
        <section aria-labelledby="overview-title">
          <div className="mb-4">
            <h2 className="text-lg font-bold tracking-tight text-[#1e355c] sm:text-xl" id="overview-title">
              Travel Overview
            </h2>
            <p className="mt-1 text-sm text-slate-500">A snapshot of your travel activity</p>
          </div>
          {isLoading ? (
            <DashboardLoadingSkeleton />
          ) : trips && (
            <div className="grid gap-4 sm:grid-cols-3">
              <StatCard
                description="Across your account"
                icon={Route}
                label="Total Trips"
                value={counts?.totalTrips ?? 0}
              />
              <StatCard
                description="Not completed or cancelled"
                icon={Bookmark}
                label="Saved Trips"
                value={counts?.savedTrips ?? 0}
              />
              <StatCard
                description="Journeys marked complete"
                icon={CheckCircle2}
                label="Completed Trips"
                value={counts?.completedTrips ?? 0}
              />
            </div>
          )}
        </section>
      )}

      {(isLoading || hasTrips) && (
        <section aria-labelledby="upcoming-title">
          <SectionHeading
            id="upcoming-title"
            action={
              hasTrips ? (
                <Link
                  className="inline-flex items-center gap-1 text-sm font-semibold text-[#1e355c] hover:text-[#147e7d]"
                  href="/saved-trips"
                >
                  View all <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              ) : null
            }
            description="Your next journeys, sorted by start date"
            title="Upcoming Trips"
          />
          {isLoading ? (
            <div aria-hidden="true" className="flex gap-4 overflow-hidden">
              {[0, 1, 2].map((item) => (
                <div className="h-64 w-[min(84vw,340px)] shrink-0 animate-pulse rounded-2xl bg-white" key={item} />
              ))}
            </div>
          ) : upcomingTrips.length > 0 ? (
            <div className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-3 sm:-mx-6 sm:px-6 lg:mx-0 lg:px-0">
              {upcomingTrips.map((trip) => <UpcomingTripCard key={trip.id} trip={trip} />)}
            </div>
          ) : (
            <div className="flex flex-col items-start gap-4 rounded-2xl border border-dashed border-[#cbdcde] bg-white p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#edf8f6] text-[#148f88]">
                  <CalendarDays aria-hidden="true" className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-semibold text-[#1e355c]">No upcoming trips yet</h3>
                  <p className="mt-1 text-sm text-slate-500">Your next planned journey will show up here.</p>
                </div>
              </div>
              <Link
                className="inline-flex min-h-10 shrink-0 items-center gap-2 rounded-xl bg-[#1e355c] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#148f88]"
                href="/create-trip"
              >
                <Plus aria-hidden="true" className="h-4 w-4" />
                Create New Trip
              </Link>
            </div>
          )}
        </section>
      )}

      {hasTrips && incompleteTrips.length > 0 && (
        <section aria-labelledby="continue-title">
          <SectionHeading
            id="continue-title"
            description="Pick up where you left off"
            title="Continue Planning"
          />
          <div className="space-y-3">
            {incompleteTrips.slice(0, 4).map((trip) => (
              <ContinuePlanningCard key={trip.id} trip={trip} />
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="destinations-title">
        <SectionHeading
          id="destinations-title"
          action={
            <Link
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#1e355c] hover:text-[#147e7d]"
              href="/discover"
            >
              Explore more <ArrowUpRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          }
          description="A few well-loved places to spark your next idea"
          title="Explore Destinations"
        />
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURED_DESTINATIONS.map((destination) => (
            <article
              className="group overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
              key={destination.name}
            >
              <Link
                aria-label={`Explore ${destination.name} in Discover`}
                className="block"
                href="/discover"
              >
                <div className="relative h-40 overflow-hidden bg-slate-100 sm:h-44">
                  <DestinationImage
                    alt={`${destination.name}, ${destination.country}`}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                    src={destination.image}
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#10233f]/65 via-transparent to-transparent" />
                  <h3 className="absolute bottom-3 left-4 text-lg font-bold text-white">
                    {destination.name}
                  </h3>
                </div>
              </Link>
              <div className="p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-[#148f88]">
                  {destination.country}
                </p>
                <p className="mt-1 min-h-10 text-sm leading-5 text-slate-600">
                  {destination.description}
                </p>
                <Link
                  className="mt-3 inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-[#1e355c] hover:text-[#147e7d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88]"
                  href={`/create-trip?search=${encodeURIComponent(destination.name)}`}
                >
                  Plan a trip <ArrowRight aria-hidden="true" className="h-4 w-4" />
                </Link>
              </div>
            </article>
          ))}
        </div>
      </section>

      {!isLoading && !dashboardError && trips?.length === 0 && (
        <p className="sr-only">No trips yet. Start planning your first journey.</p>
      )}
    </main>
  );
}
