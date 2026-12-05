"use client";

import Image from "next/image";
import {
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowLeftRight,
  ArrowRight,
  Bike,
  Bus,
  CalendarDays,
  Car,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock3,
  LoaderCircle,
  MapPin,
  Navigation,
  Pencil,
  Search,
  Sparkles,
  Train,
} from "lucide-react";
import { searchGeoapifyPlaces } from "@/features/maps/providers/geoapify";
import {
  getGeoapifyRouteEstimate,
  type RouteEstimate,
  type RoutingMode,
} from "@/features/maps/providers/geoapify-routing";
import type { Location } from "@/features/maps/types";

type TripType = "one-way" | "round-trip";
type Step = "route" | "details" | "review";
type TransportMode = RoutingMode;

interface TripDetails {
  startDate: string;
  endDate: string;
  duration: number;
  isOneDayTrip: boolean;
}

interface TripFormState {
  origin: Location | null;
  destination: Location | null;
  tripType: TripType;
  details: TripDetails | null;
  transportMode: TransportMode;
}

type EstimateState =
  | { status: "loading" }
  | { status: "ready"; estimate: RouteEstimate }
  | { status: "unavailable"; message: string };

const STORAGE_KEYS = [
  "fromLocation",
  "toLocation",
  "details",
  "style",
  "tripType",
  "exploreSelectedPlaces",
] as const;

const STEPS: { id: Step; label: string }[] = [
  { id: "route", label: "Route" },
  { id: "details", label: "Trip Details" },
  { id: "review", label: "Review" },
];

const TRANSPORT_OPTIONS: {
  id: TransportMode;
  label: string;
  description: string;
  icon: typeof Car;
}[] = [
  { id: "car", label: "Car", description: "Road routing", icon: Car },
  { id: "bike", label: "Bike", description: "Bicycle routing", icon: Bike },
  { id: "bus", label: "Bus", description: "Public transit", icon: Bus },
  { id: "train", label: "Train", description: "Public transit", icon: Train },
];

const GEOAPIFY_API_KEY = process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY;
const DAY_IN_MILLISECONDS = 24 * 60 * 60 * 1000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function getLocalDateString(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

function getDurationInDays(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 0;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.floor((end - start) / DAY_IN_MILLISECONDS) + 1;
}

function sameLocation(origin: Location, destination: Location): boolean {
  const normalizedOrigin = origin.name.trim().toLocaleLowerCase();
  const normalizedDestination = destination.name.trim().toLocaleLowerCase();
  if (normalizedOrigin && normalizedOrigin === normalizedDestination) return true;

  if (
    typeof origin.lat !== "number" ||
    typeof origin.lng !== "number" ||
    typeof destination.lat !== "number" ||
    typeof destination.lng !== "number"
  ) {
    return false;
  }

  const toRadians = (degrees: number) => degrees * (Math.PI / 180);
  const latitudeDifference = toRadians(destination.lat - origin.lat);
  const longitudeDifference = toRadians(destination.lng - origin.lng);
  const latitudeOrigin = toRadians(origin.lat);
  const latitudeDestination = toRadians(destination.lat);
  const a =
    Math.sin(latitudeDifference / 2) ** 2 +
    Math.cos(latitudeOrigin) *
      Math.cos(latitudeDestination) *
      Math.sin(longitudeDifference / 2) ** 2;
  const distanceKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return distanceKm < 0.01;
}

function readSavedTripState(): Partial<TripFormState> {
  const read = <T,>(key: string): T | null => {
    const value = sessionStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : null;
  };

  const savedDetails = read<TripDetails>("details");
  const savedStyle = read<{ transport?: string }>("style");
  const savedTripType = read<string>("tripType");
  const savedMode = TRANSPORT_OPTIONS.some((option) => option.id === savedStyle?.transport)
    ? (savedStyle?.transport as TransportMode)
    : "car";

  return {
    origin: read<Location>("fromLocation"),
    destination: read<Location>("toLocation"),
    details: savedDetails,
    transportMode: savedMode,
    tripType: savedTripType === "round-trip" ? "round-trip" : "one-way",
  };
}

function getApiErrorMessage(value: unknown): string | null {
  if (typeof value !== "object" || value === null || !("error" in value)) return null;
  const error = value.error;
  if (typeof error === "string") return error;
  if (typeof error === "object" && error !== null && "message" in error) {
    return typeof error.message === "string" ? error.message : null;
  }
  return null;
}

function getCreatedTripId(value: unknown): string | null {
  if (
    typeof value !== "object" ||
    value === null ||
    !("trip" in value) ||
    typeof value.trip !== "object" ||
    value.trip === null ||
    !("id" in value.trip)
  ) {
    return null;
  }
  return typeof value.trip.id === "string" ? value.trip.id : null;
}

function formatDate(value: string): string {
  if (!value) return "Not set";
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(date);
}

function formatDistance(distanceKm: number): string {
  return `${distanceKm >= 100 ? Math.round(distanceKm) : distanceKm.toFixed(1)} km`;
}

function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours === 0) return `${remainingMinutes} min`;
  if (remainingMinutes === 0) return `${hours} hr`;
  return `${hours} hr ${remainingMinutes} min`;
}

function StepProgress({
  currentStep,
  onStepClick,
}: {
  currentStep: Step;
  onStepClick: (step: Step) => void;
}) {
  const currentIndex = STEPS.findIndex((step) => step.id === currentStep);

  return (
    <nav aria-label="Trip creation progress" className="flex items-center">
      {STEPS.map((step, index) => {
        const completed = index < currentIndex;
        const active = index === currentIndex;
        const canGoBack = index < currentIndex;

        return (
          <div className="flex min-w-0 flex-1 items-center" key={step.id}>
            <button
              type="button"
              onClick={() => canGoBack && onStepClick(step.id)}
              disabled={!canGoBack}
              aria-current={active ? "step" : undefined}
              className={`flex min-w-0 items-center gap-2 rounded-full px-2 py-1.5 text-left text-xs font-semibold transition-colors sm:gap-2.5 sm:px-3 sm:text-sm ${
                active
                  ? "text-[#1e355c]"
                  : completed
                    ? "cursor-pointer text-[#147e7d] hover:bg-[#eaf7f5]"
                    : "text-slate-400"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs ${
                  active
                    ? "bg-[#1e355c] text-white"
                    : completed
                      ? "bg-[#148f88] text-white"
                      : "bg-slate-100 text-slate-500"
                }`}
              >
                {completed ? <Check className="h-4 w-4" /> : index + 1}
              </span>
              <span className="truncate">{step.label}</span>
            </button>
            {index < STEPS.length - 1 && (
              <span
                aria-hidden="true"
                className={`mx-1 h-px flex-1 sm:mx-2 ${
                  completed ? "bg-[#148f88]" : "bg-slate-200"
                }`}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}

function LocationSearch({
  label,
  placeholder,
  initialValue,
  searchOnMount = false,
  onLocationSelect,
  onLocationEdit,
  error,
}: {
  label: string;
  placeholder: string;
  initialValue: string;
  searchOnMount?: boolean;
  onLocationSelect: (location: Location) => void;
  onLocationEdit: () => void;
  error?: string;
}) {
  const [query, setQuery] = useState(initialValue);
  const [suggestions, setSuggestions] = useState<Location[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isOpen, setIsOpen] = useState(false);
  const [shouldSearch, setShouldSearch] = useState(searchOnMount);
  const [searchError, setSearchError] = useState("");
  const searchVersion = useRef(0);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    setShouldSearch(true);
    onLocationEdit();
    setIsOpen(true);
    setSearchError("");
    setSuggestions([]);
    setIsLoading(false);
  };

  useEffect(() => {
    const trimmedQuery = query.trim();
    if (!shouldSearch || trimmedQuery.length < 2) return;

    const requestVersion = ++searchVersion.current;
    const timeoutId = window.setTimeout(() => {
      if (!GEOAPIFY_API_KEY) {
        setSearchError("Location search is not configured.");
        setSuggestions([]);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      void searchGeoapifyPlaces(trimmedQuery, GEOAPIFY_API_KEY)
        .then((locations) => {
          if (requestVersion === searchVersion.current) {
            setSuggestions(locations);
            setSearchError("");
          }
        })
        .catch((error: unknown) => {
          if (requestVersion === searchVersion.current) {
            console.error("Location search failed:", error);
            setSuggestions([]);
            setSearchError("Location search is unavailable. Please try again.");
          }
        })
        .finally(() => {
          if (requestVersion === searchVersion.current) setIsLoading(false);
        });
    }, 300);

    return () => {
      window.clearTimeout(timeoutId);
      searchVersion.current += 1;
    };
  }, [query, shouldSearch]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative min-w-0" ref={containerRef}>
      <label className="mb-2 block text-sm font-semibold text-slate-700">
        {label} <span className="text-rose-600">*</span>
      </label>
      <div
        className={`flex h-12 items-center gap-3 rounded-xl border bg-white px-3 transition focus-within:ring-2 focus-within:ring-[#148f88]/20 ${
          error
            ? "border-rose-400 focus-within:border-rose-500"
            : "border-slate-200 focus-within:border-[#148f88]"
        }`}
      >
        <Search className="h-4 w-4 shrink-0 text-[#27788e]" />
        <input
          aria-label={label}
          aria-invalid={Boolean(error)}
          autoComplete="off"
          className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400"
          onChange={(event) => handleQueryChange(event.target.value)}
          onFocus={() => setIsOpen(true)}
          placeholder={placeholder}
          value={query}
        />
        {isLoading && (
          <LoaderCircle aria-label="Searching locations" className="h-4 w-4 animate-spin text-[#27788e]" />
        )}
      </div>
      {error && (
        <p className="mt-1.5 flex items-center gap-1 text-xs text-rose-600">
          <AlertCircle className="h-3.5 w-3.5" />
          {error}
        </p>
      )}
      {searchError && !error && (
        <p role="status" className="mt-1.5 text-xs text-amber-700">{searchError}</p>
      )}
      {isOpen && suggestions.length > 0 && (
        <div className="absolute z-30 mt-2 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 shadow-xl">
          {suggestions.map((location) => (
            <button
              className="flex w-full items-start gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-[#edf8f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88]"
              key={location.id}
              onClick={() => {
                setQuery(location.name);
                setShouldSearch(false);
                onLocationSelect(location);
                setIsOpen(false);
              }}
              type="button"
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#148f88]" />
              <span className="min-w-0">
                <span className="block truncate text-sm font-medium text-slate-800">
                  {location.name}
                </span>
                <span className="block truncate text-xs text-slate-500">
                  {[location.city, location.state, location.country].filter(Boolean).join(", ")}
                </span>
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function RouteStep({
  origin,
  destination,
  tripType,
  searchQuery,
  onOriginChange,
  onDestinationChange,
  onTripTypeChange,
  onContinue,
}: {
  origin: Location | null;
  destination: Location | null;
  tripType: TripType;
  searchQuery: string | null;
  onOriginChange: (location: Location | null) => void;
  onDestinationChange: (location: Location | null) => void;
  onTripTypeChange: (tripType: TripType) => void;
  onContinue: () => void;
}) {
  const [errors, setErrors] = useState<{ origin?: string; destination?: string }>({});
  const [swapVersion, setSwapVersion] = useState(0);

  const handleContinue = () => {
    const nextErrors: { origin?: string; destination?: string } = {};
    if (!origin) nextErrors.origin = "Choose a starting location from the suggestions.";
    if (!destination) nextErrors.destination = "Choose a destination from the suggestions.";
    if (origin && destination && sameLocation(origin, destination)) {
      nextErrors.destination = "Origin and destination must be different.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) onContinue();
  };

  return (
    <section aria-labelledby="route-title" className="space-y-6">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eaf7f5] text-[#148f88]">
          <Navigation className="h-5 w-5" />
        </div>
        <h2 className="text-xl font-bold text-[#1e355c] sm:text-2xl" id="route-title">
          Trip Route
        </h2>
        <p className="mt-1 text-sm text-slate-500">Choose your trip type and locations</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {([
          ["one-way", "One Way", "Travel to one destination", ArrowRight],
          ["round-trip", "Round Trip", "Return to your starting point", ArrowLeftRight],
        ] as const).map(([id, label, description, Icon]) => {
          const selected = tripType === id;
          return (
            <button
              aria-pressed={selected}
              className={`relative flex min-h-24 items-center gap-4 rounded-2xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88] ${
                selected
                  ? "border-[#148f88] bg-[#edf8f6] shadow-sm"
                  : "border-slate-200 bg-white hover:border-[#9bcfca]"
              }`}
              key={id}
              onClick={() => onTripTypeChange(id)}
              type="button"
            >
              <span className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${
                selected ? "bg-[#148f88] text-white" : "bg-slate-100 text-slate-600"
              }`}>
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-[#1e355c]">{label}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{description}</span>
              </span>
              {selected && <CheckCircle2 className="h-5 w-5 shrink-0 text-[#148f88]" />}
            </button>
          );
        })}
      </div>

      <div className="space-y-4 rounded-2xl border border-slate-100 bg-slate-50/70 p-4 sm:p-5">
        <LocationSearch
          error={errors.origin}
          initialValue={origin?.name ?? ""}
          key={`origin-${swapVersion}`}
          label="From"
          onLocationEdit={() => {
            onOriginChange(null);
            setErrors((current) => ({ ...current, origin: undefined }));
          }}
          onLocationSelect={(location) => {
            onOriginChange(location);
            setErrors((current) => ({ ...current, origin: undefined }));
          }}
          placeholder="Search starting location"
        />

        <div className="flex justify-center">
          <button
            aria-label="Swap origin and destination"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-[#1e355c] shadow-sm transition hover:border-[#148f88] hover:text-[#148f88] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88]"
            onClick={() => {
              onOriginChange(destination);
              onDestinationChange(origin);
              setSwapVersion((version) => version + 1);
              setErrors({});
            }}
            type="button"
          >
            <ArrowLeftRight className="h-4 w-4" />
          </button>
        </div>

        <LocationSearch
          error={errors.destination}
          initialValue={destination?.name ?? searchQuery ?? ""}
          searchOnMount={!destination && Boolean(searchQuery)}
          key={`destination-${swapVersion}`}
          label="To"
          onLocationEdit={() => {
            onDestinationChange(null);
            setErrors((current) => ({ ...current, destination: undefined }));
          }}
          onLocationSelect={(location) => {
            onDestinationChange(location);
            setErrors((current) => ({ ...current, destination: undefined }));
          }}
          placeholder="Search destination"
        />
      </div>

      <p className="rounded-xl bg-[#edf8f6] px-4 py-3 text-xs leading-5 text-[#355b63]">
        {tripType === "round-trip"
          ? "Round trip: you’ll return to your starting location without entering it again."
          : "One way: travel from your starting location to your destination."}
        <span className="mt-1 block text-slate-500">
          Location picking from Explore Map is not available yet; use location search above.
        </span>
      </p>

      <button
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1e355c] to-[#148f88] px-5 font-semibold text-white shadow-md transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88] focus-visible:ring-offset-2"
        onClick={handleContinue}
        type="button"
      >
        Continue <ArrowRight className="h-4 w-4" />
      </button>
    </section>
  );
}

function EstimatePanel({
  estimateState,
  mode,
}: {
  estimateState: EstimateState;
  mode: TransportMode;
}) {
  const selectedMode = TRANSPORT_OPTIONS.find((option) => option.id === mode);

  return (
    <div className="rounded-2xl border border-[#dceaf2] bg-gradient-to-br from-[#eef5fc] to-[#edf8f6] p-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#27788e] shadow-sm">
          <Navigation className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="text-sm font-bold text-[#1e355c]">
            Estimated Distance &amp; Time{selectedMode ? ` (by ${selectedMode.label})` : ""}
          </h3>
          {estimateState.status === "loading" && (
            <p className="mt-2 flex items-center gap-2 text-sm text-slate-600" role="status">
              <LoaderCircle className="h-4 w-4 animate-spin text-[#148f88]" />
              Updating route estimate…
            </p>
          )}
          {estimateState.status === "ready" && (
            <>
              <p className="mt-2 text-lg font-bold text-[#1e355c]">
                {formatDistance(estimateState.estimate.distanceKm)}{" "}
                <span className="text-slate-400">·</span>{" "}
                {formatDuration(estimateState.estimate.durationMinutes)}
              </p>
              {(mode === "bus" || mode === "train") && (
                <p className="mt-1 text-xs leading-5 text-slate-600">
                  Uses available public-transit routing; the route may combine bus, rail, and walking.
                  It is not a bus-only or train-only guarantee.
                </p>
              )}
            </>
          )}
          {estimateState.status === "unavailable" && (
            <p className="mt-2 flex items-start gap-2 text-sm text-slate-600" role="status">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#27788e]" />
              <span>{estimateState.message}</span>
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailsStep({
  initialDetails,
  transportMode,
  onTransportModeChange,
  estimateState,
  onBack,
  onContinue,
}: {
  initialDetails: TripDetails | null;
  transportMode: TransportMode;
  onTransportModeChange: (mode: TransportMode) => void;
  estimateState: EstimateState;
  onBack: () => void;
  onContinue: (details: TripDetails) => void;
}) {
  const today = getLocalDateString();
  const defaultStartDate = initialDetails?.startDate || today;
  const [startDate, setStartDate] = useState(defaultStartDate);
  const [endDate, setEndDate] = useState(
    initialDetails?.endDate || addDays(defaultStartDate, 1)
  );
  const [isOneDayTrip, setIsOneDayTrip] = useState(
    initialDetails?.isOneDayTrip ?? true
  );
  const [errors, setErrors] = useState<{ startDate?: string; endDate?: string }>({});
  const duration = isOneDayTrip ? 1 : getDurationInDays(startDate, endDate);

  const handleContinue = () => {
    const nextErrors: { startDate?: string; endDate?: string } = {};
    if (!startDate) nextErrors.startDate = "Start date is required.";
    if (!isOneDayTrip && !endDate) nextErrors.endDate = "End date is required.";
    if (!isOneDayTrip && startDate && endDate && endDate < startDate) {
      nextErrors.endDate = "End date cannot be earlier than the start date.";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const tripEndDate = isOneDayTrip ? startDate : endDate;
    onContinue({
      startDate,
      endDate: tripEndDate,
      duration: isOneDayTrip ? 1 : getDurationInDays(startDate, tripEndDate),
      isOneDayTrip,
    });
  };

  return (
    <section aria-labelledby="details-title" className="space-y-6">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eaf7f5] text-[#148f88]">
          <CalendarDays className="h-5 w-5" />
        </div>
        <h2 className="text-xl font-bold text-[#1e355c] sm:text-2xl" id="details-title">
          Trip Details
        </h2>
        <p className="mt-1 text-sm text-slate-500">Set your dates and how you’ll travel</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="trip-start-date">
            Start Date <span className="text-rose-600">*</span>
          </label>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#27788e]" />
            <input
              aria-invalid={Boolean(errors.startDate)}
              className={`h-12 w-full rounded-xl border bg-white pl-10 pr-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-[#148f88]/20 ${
                errors.startDate ? "border-rose-400" : "border-slate-200 focus:border-[#148f88]"
              }`}
              id="trip-start-date"
              min={today}
              onChange={(event) => {
                const nextStartDate = event.target.value;
                setStartDate(nextStartDate);
                if (!isOneDayTrip && endDate < nextStartDate) setEndDate(nextStartDate);
                setErrors((current) => ({ ...current, startDate: undefined, endDate: undefined }));
              }}
              type="date"
              value={startDate}
            />
          </div>
          {errors.startDate && <p className="mt-1.5 text-xs text-rose-600">{errors.startDate}</p>}
        </div>
        <button
          aria-checked={isOneDayTrip}
          className="flex min-h-12 items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88]"
          onClick={() => {
            const nextValue = !isOneDayTrip;
            if (!nextValue && endDate < startDate) setEndDate(addDays(startDate, 1));
            setIsOneDayTrip(nextValue);
            setErrors((current) => ({ ...current, endDate: undefined }));
          }}
          role="switch"
          type="button"
        >
          One-Day Trip
          <span className={`relative h-6 w-11 rounded-full transition-colors ${isOneDayTrip ? "bg-[#148f88]" : "bg-slate-300"}`}>
            <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${isOneDayTrip ? "translate-x-[22px]" : "translate-x-0.5"}`} />
          </span>
        </button>
      </div>

      {!isOneDayTrip && (
        <div>
          <label className="mb-2 block text-sm font-semibold text-slate-700" htmlFor="trip-end-date">
            End Date <span className="text-rose-600">*</span>
          </label>
          <div className="relative">
            <CalendarDays className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#27788e]" />
            <input
              aria-invalid={Boolean(errors.endDate)}
              className={`h-12 w-full rounded-xl border bg-white pl-10 pr-3 text-sm text-slate-800 outline-none focus:ring-2 focus:ring-[#148f88]/20 ${
                errors.endDate ? "border-rose-400" : "border-slate-200 focus:border-[#148f88]"
              }`}
              id="trip-end-date"
              min={startDate || today}
              onChange={(event) => {
                setEndDate(event.target.value);
                setErrors((current) => ({ ...current, endDate: undefined }));
              }}
              type="date"
              value={endDate}
            />
          </div>
          {errors.endDate && <p className="mt-1.5 text-xs text-rose-600">{errors.endDate}</p>}
        </div>
      )}

      <p className="rounded-xl bg-[#edf8f6] px-4 py-3 text-sm text-[#355b63]">
        Your trip is planned for{" "}
        <strong className="font-bold text-[#1e355c]">
          {duration || 0} day{duration === 1 ? "" : "s"}
        </strong>
        {startDate && ` (${formatDate(startDate)}${isOneDayTrip ? "" : ` – ${formatDate(endDate)}`})`}.
      </p>

      <div>
        <h3 className="mb-3 text-sm font-bold text-[#1e355c]">Transportation Mode</h3>
        <p className="mb-3 text-xs text-slate-500">Choose how you plan to travel</p>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {TRANSPORT_OPTIONS.map(({ id, label, description, icon: Icon }) => {
            const selected = id === transportMode;
            return (
              <button
                aria-pressed={selected}
                className={`relative flex min-h-28 flex-col items-center justify-center gap-2 rounded-2xl border p-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88] ${
                  selected
                    ? "border-[#148f88] bg-[#edf8f6] shadow-sm"
                    : "border-slate-200 bg-white hover:border-[#9bcfca]"
                }`}
                key={id}
                onClick={() => onTransportModeChange(id)}
                type="button"
              >
                {selected && <CheckCircle2 className="absolute right-2 top-2 h-4 w-4 text-[#148f88]" />}
                <Icon className={`h-6 w-6 ${selected ? "text-[#148f88]" : "text-[#1e355c]"}`} />
                <span className="font-bold text-[#1e355c]">{label}</span>
                <span className="text-[11px] text-slate-500">{description}</span>
              </button>
            );
          })}
        </div>
      </div>

      <EstimatePanel estimateState={estimateState} mode={transportMode} />

      <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-5">
        <button
          className="inline-flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#1e355c]"
          onClick={onBack}
          type="button"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
        <button
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1e355c] to-[#148f88] px-6 text-sm font-semibold text-white shadow-md transition hover:brightness-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88] focus-visible:ring-offset-2"
          onClick={handleContinue}
          type="button"
        >
          Continue <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}

function ReviewCard({
  title,
  icon: Icon,
  onEdit,
  children,
}: {
  title: string;
  icon: typeof MapPin;
  onEdit: () => void;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 font-bold text-[#1e355c]">
          <Icon className="h-4 w-4 text-[#148f88]" />
          {title}
        </h3>
        <button
          className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-[#1e355c] hover:bg-[#edf8f6] hover:text-[#148f88]"
          onClick={onEdit}
          type="button"
        >
          <Pencil className="h-3.5 w-3.5" /> Edit
        </button>
      </div>
      {children}
    </section>
  );
}

function ReviewStep({
  tripType,
  origin,
  destination,
  details,
  transportMode,
  estimateState,
  isGenerating,
  error,
  onEditRoute,
  onEditDetails,
  onGenerate,
  onBack,
}: {
  tripType: TripType;
  origin: Location;
  destination: Location;
  details: TripDetails;
  transportMode: TransportMode;
  estimateState: EstimateState;
  isGenerating: boolean;
  error: string;
  onEditRoute: () => void;
  onEditDetails: () => void;
  onGenerate: () => void;
  onBack: () => void;
}) {
  const modeName = TRANSPORT_OPTIONS.find((option) => option.id === transportMode)?.label ?? transportMode;

  return (
    <section aria-labelledby="review-title" className="space-y-5">
      <div className="text-center">
        <div className="mx-auto mb-3 flex h-11 w-11 items-center justify-center rounded-2xl bg-[#eaf7f5] text-[#148f88]">
          <CheckCircle2 className="h-5 w-5" />
        </div>
        <h2 className="text-xl font-bold text-[#1e355c] sm:text-2xl" id="review-title">
          Review Your Trip
        </h2>
        <p className="mt-1 text-sm text-slate-500">Check the details before generating your itinerary</p>
      </div>

      <ReviewCard icon={MapPin} onEdit={onEditRoute} title="Route">
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between gap-4">
            <dt className="text-slate-500">Trip type</dt>
            <dd className="font-semibold text-slate-800">{tripType === "round-trip" ? "Round Trip" : "One Way"}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">From</dt>
            <dd className="break-words font-semibold text-slate-800">{origin.name}</dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">To</dt>
            <dd className="break-words font-semibold text-slate-800">{destination.name}</dd>
          </div>
          {tripType === "round-trip" && (
            <div className="flex items-center gap-2 pt-1 text-xs font-medium text-[#147e7d]">
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Return to {origin.name}
            </div>
          )}
        </dl>
      </ReviewCard>

      <ReviewCard icon={CalendarDays} onEdit={onEditDetails} title="Trip Details">
        <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs font-medium text-slate-500">Start Date</dt>
            <dd className="mt-0.5 font-semibold text-slate-800">{formatDate(details.startDate)}</dd>
          </div>
          {!details.isOneDayTrip && (
            <div>
              <dt className="text-xs font-medium text-slate-500">End Date</dt>
              <dd className="mt-0.5 font-semibold text-slate-800">{formatDate(details.endDate)}</dd>
            </div>
          )}
          <div>
            <dt className="text-xs font-medium text-slate-500">Duration</dt>
            <dd className="mt-0.5 font-semibold text-slate-800">
              {details.duration} day{details.duration === 1 ? "" : "s"}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-slate-500">Transportation</dt>
            <dd className="mt-0.5 font-semibold text-slate-800">{modeName}</dd>
          </div>
          <div className="sm:col-span-2">
            <dt className="text-xs font-medium text-slate-500">Estimated distance and travel time</dt>
            <dd className="mt-0.5 font-semibold text-slate-800">
              {estimateState.status === "ready"
                ? `${formatDistance(estimateState.estimate.distanceKm)} · ${formatDuration(estimateState.estimate.durationMinutes)}`
                : estimateState.status === "loading"
                  ? "Updating estimate…"
                  : "Unavailable"}
            </dd>
            {estimateState.status === "unavailable" && (
              <dd className="mt-1 text-xs leading-5 text-slate-500">{estimateState.message}</dd>
            )}
            {(transportMode === "bus" || transportMode === "train") &&
              estimateState.status === "ready" && (
                <dd className="mt-1 text-xs leading-5 text-slate-500">
                  Public-transit estimate; available route modes may be combined.
                </dd>
              )}
          </div>
        </dl>
      </ReviewCard>

      <div className="rounded-2xl border border-[#dceaf2] bg-gradient-to-br from-[#eef5fc] to-[#edf8f6] p-4 text-center">
        <Sparkles className="mx-auto h-5 w-5 text-[#148f88]" />
        <p className="mt-1 text-sm font-bold text-[#1e355c]">Ready to plan your adventure?</p>
        <p className="mt-1 text-xs text-slate-600">Generate a personalized AI itinerary for your route.</p>
      </div>

      {error && (
        <p className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700" role="alert">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          {error}
        </p>
      )}

      <button
        className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#1e355c] to-[#148f88] px-5 font-bold text-white shadow-md transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88] focus-visible:ring-offset-2"
        disabled={isGenerating}
        onClick={onGenerate}
        type="button"
      >
        {isGenerating ? (
          <>
            <LoaderCircle className="h-5 w-5 animate-spin" />
            Generating your itinerary…
          </>
        ) : (
          <>
            <Sparkles className="h-5 w-5" />
            Generate My AI Itinerary
            <ChevronRight className="h-5 w-5" />
          </>
        )}
      </button>

      <div className="flex justify-start border-t border-slate-100 pt-4">
        <button
          className="inline-flex min-h-10 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-[#1e355c]"
          onClick={onBack}
          type="button"
        >
          <ArrowLeft className="h-4 w-4" /> Back
        </button>
      </div>
    </section>
  );
}

function CreateTripWizard({ searchQuery }: { searchQuery: string | null }) {
  const router = useRouter();
  const [isLoaded, setIsLoaded] = useState(false);
  const [step, setStep] = useState<Step>("route");
  const [origin, setOrigin] = useState<Location | null>(null);
  const [destination, setDestination] = useState<Location | null>(null);
  const [tripType, setTripType] = useState<TripType>("one-way");
  const [details, setDetails] = useState<TripDetails | null>(null);
  const [transportMode, setTransportMode] = useState<TransportMode>("car");
  const [routeEstimateResult, setRouteEstimateResult] = useState<{
    key: string;
    state: EstimateState;
  }>({
    key: "",
    state: { status: "loading" },
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationError, setGenerationError] = useState("");

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      void (async () => {
        if (!active) return;
        if (sessionStorage.getItem("clearTripData") === "true") {
          sessionStorage.removeItem("clearTripData");
          STORAGE_KEYS.forEach((key) => sessionStorage.removeItem(key));
        }

        const hasSavedTravelMode = sessionStorage.getItem("style") !== null;
        try {
          const saved = readSavedTripState();
          setOrigin(saved.origin ?? null);
          setDestination(saved.destination ?? null);
          setDetails(saved.details ?? null);
          setTripType(saved.tripType ?? "one-way");
          setTransportMode(saved.transportMode ?? "car");
        } catch (error) {
          console.error("Saved trip details could not be restored:", error);
          STORAGE_KEYS.forEach((key) => sessionStorage.removeItem(key));
        }

        if (!hasSavedTravelMode) {
          try {
            const response = await fetch("/api/settings", { cache: "no-store" });
            if (response.status !== 401) {
              const result: unknown = await response.json();
              if (!response.ok) {
                throw new Error(
                  result && typeof result === "object" && "error" in result &&
                    typeof result.error === "string"
                    ? result.error
                    : "Default travel preference could not be loaded.",
                );
              }
              if (active && isRecord(result) && isRecord(result.preferences)) {
                const preferredMode = result.preferences.defaultTravelMode;
                if (
                  typeof preferredMode === "string" &&
                  TRANSPORT_OPTIONS.some((option) => option.id === preferredMode)
                ) {
                  setTransportMode(preferredMode as TransportMode);
                }
              }
            }
          } catch (error) {
            if (active) console.error("Default travel preference could not be loaded:", error);
          }
        }
        if (active) setIsLoaded(true);
      })();
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    if (origin) sessionStorage.setItem("fromLocation", JSON.stringify(origin));
    else sessionStorage.removeItem("fromLocation");
    if (destination) sessionStorage.setItem("toLocation", JSON.stringify(destination));
    else sessionStorage.removeItem("toLocation");
    if (details) sessionStorage.setItem("details", JSON.stringify(details));
    else sessionStorage.removeItem("details");
    sessionStorage.setItem("style", JSON.stringify({ transport: transportMode }));
    sessionStorage.setItem("tripType", JSON.stringify(tripType));
  }, [isLoaded, origin, destination, details, transportMode, tripType]);

  useEffect(() => {
    const requestKey = [
      origin?.lat,
      origin?.lng,
      destination?.lat,
      destination?.lng,
      transportMode,
      tripType,
    ].join(":");
    const hasCoordinates =
      typeof origin?.lat === "number" &&
      typeof origin.lng === "number" &&
      typeof destination?.lat === "number" &&
      typeof destination.lng === "number";
    if (!origin || !destination || !hasCoordinates || sameLocation(origin, destination)) return;

    const controller = new AbortController();
    void getGeoapifyRouteEstimate(
      origin,
      destination,
      transportMode,
      tripType,
      GEOAPIFY_API_KEY,
      controller.signal
    )
      .then((estimate) =>
        setRouteEstimateResult({ key: requestKey, state: { status: "ready", estimate } })
      )
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        console.error("Route estimate unavailable:", error);
        setRouteEstimateResult({
          key: requestKey,
          state: {
            status: "unavailable",
            message: GEOAPIFY_API_KEY
              ? "No reliable route estimate is available for this mode and route."
              : "Route estimates are unavailable because routing is not configured.",
          },
        });
      });
    return () => controller.abort();
  }, [origin, destination, transportMode, tripType]);

  const estimateRequestKey = [
    origin?.lat,
    origin?.lng,
    destination?.lat,
    destination?.lng,
    transportMode,
    tripType,
  ].join(":");
  const hasRouteCoordinates =
    typeof origin?.lat === "number" &&
    typeof origin.lng === "number" &&
    typeof destination?.lat === "number" &&
    typeof destination.lng === "number";
  const estimateState: EstimateState =
    !origin || !destination || !hasRouteCoordinates
      ? {
          status: "unavailable",
          message: "A route estimate is unavailable without coordinates for both locations.",
        }
      : sameLocation(origin, destination)
        ? {
            status: "unavailable",
            message: "Choose different starting and destination locations to estimate a route.",
          }
        : routeEstimateResult.key === estimateRequestKey
          ? routeEstimateResult.state
          : { status: "loading" };

  const goToStep = useCallback((nextStep: Step) => {
    setStep(nextStep);
    setGenerationError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  const handleGenerate = async () => {
    if (isGenerating) return;
    setGenerationError("");

    if (!origin || !destination || sameLocation(origin, destination)) {
      setGenerationError("Please review and correct your route before generating.");
      goToStep("route");
      return;
    }
    if (!details || !details.startDate || !details.endDate || details.duration < 1) {
      setGenerationError("Please complete your trip dates before generating.");
      goToStep("details");
      return;
    }

    setIsGenerating(true);
    try {
      const response = await fetch("/api/trips", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          trip_type: tripType,
          origin_name: origin.name,
          origin_lat: origin.lat ?? null,
          origin_lng: origin.lng ?? null,
          destination_name: destination.name,
          destination_lat: destination.lat ?? null,
          destination_lng: destination.lng ?? null,
          start_date: details.startDate,
          end_date: details.endDate,
          trip_days: details.isOneDayTrip
            ? 1
            : getDurationInDays(details.startDate, details.endDate),
          travel_mode: transportMode,
        }),
      });

      const data: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        const message =
          getApiErrorMessage(data) ??
          "We couldn’t generate your itinerary. Please try again.";
        throw new Error(message);
      }
      const tripId = getCreatedTripId(data);
      if (!tripId) {
        throw new Error("The itinerary was created, but the result page could not be opened.");
      }

      STORAGE_KEYS.forEach((key) => sessionStorage.removeItem(key));
      sessionStorage.removeItem("clearTripData");
      router.push(`/itinerary/${encodeURIComponent(tripId)}`);
    } catch (error) {
      console.error("AI itinerary generation failed:", error);
      setGenerationError(
        error instanceof Error
          ? error.message
          : "We couldn’t generate your itinerary. Please try again."
      );
      setIsGenerating(false);
    }
  };

  if (!isLoaded) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
        <LoaderCircle className="mr-2 h-4 w-4 animate-spin text-[#148f88]" />
        Loading your trip details…
      </div>
    );
  }

  const activeStepIndex = STEPS.findIndex((item) => item.id === step);
  const selectedModeName = TRANSPORT_OPTIONS.find((option) => option.id === transportMode)?.label;
  const canReview = origin && destination && details && selectedModeName;

  return (
    <div className="min-h-full bg-[#f7fafc] p-4 sm:p-6 lg:p-8">
      <div className="mx-auto w-full max-w-5xl space-y-5">
        <section className="relative isolate flex min-h-36 items-end overflow-hidden rounded-2xl bg-[#1e355c] px-5 py-5 text-white shadow-sm sm:min-h-40 sm:px-8 sm:py-6">
          <Image
            alt=""
            className="object-cover"
            fill
            priority
            sizes="(max-width: 1024px) 100vw, 1024px"
            src="https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?w=1400&h=500&fit=crop&auto=format"
            unoptimized
          />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#10233f]/90 via-[#153f5d]/65 to-[#148f88]/35" />
          <div className="relative z-10">
            <p className="mb-1 inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white/90">
              <Sparkles className="h-3.5 w-3.5 text-[#8ce0d4]" />
              YOUR NEXT JOURNEY STARTS HERE
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">
              Create Your Perfect Trip
            </h1>
            <p className="mt-1 max-w-xl text-sm text-white/80">
              Let AI craft a personalized itinerary just for you.
            </p>
          </div>
        </section>

        <div className="rounded-2xl border border-slate-100 bg-white px-2 py-3 shadow-sm sm:px-5">
          <StepProgress
            currentStep={step}
            onStepClick={(targetStep) => goToStep(targetStep)}
          />
        </div>

        <div className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-100 bg-white p-4 shadow-sm sm:p-6 lg:p-8">
          {step === "route" && (
            <RouteStep
              destination={destination}
              onContinue={() => goToStep("details")}
              onDestinationChange={setDestination}
              onOriginChange={setOrigin}
              onTripTypeChange={setTripType}
              origin={origin}
              searchQuery={searchQuery}
              tripType={tripType}
            />
          )}
          {step === "details" && (
            <DetailsStep
              estimateState={estimateState}
              initialDetails={details}
              onBack={() => goToStep("route")}
              onContinue={(nextDetails) => {
                setDetails(nextDetails);
                goToStep("review");
              }}
              onTransportModeChange={setTransportMode}
              transportMode={transportMode}
            />
          )}
          {step === "review" && canReview && (
            <ReviewStep
              details={details}
              destination={destination}
              error={generationError}
              estimateState={estimateState}
              isGenerating={isGenerating}
              onBack={() => goToStep("details")}
              onEditDetails={() => goToStep("details")}
              onEditRoute={() => goToStep("route")}
              onGenerate={handleGenerate}
              origin={origin}
              transportMode={transportMode}
              tripType={tripType}
            />
          )}
          {step === "review" && !canReview && (
            <div className="space-y-4 text-center">
              <p className="text-sm text-slate-600">Complete your route and trip details to review.</p>
              <button
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#1e355c] to-[#148f88] px-5 py-3 text-sm font-semibold text-white"
                onClick={() => goToStep("route")}
                type="button"
              >
                Back to Route <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          )}
          {activeStepIndex > 0 && step === "route" && (
            <div className="mt-4 border-t border-slate-100 pt-4 text-center text-xs text-slate-400">
              Route details are saved as you move between steps.
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 pb-2 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4 text-[#148f88]" />
            Three simple steps
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Clock3 className="h-4 w-4 text-[#27788e]" />
            Your trip is saved to your account
          </span>
        </div>
      </div>
    </div>
  );
}

function CreateTripPageContent() {
  const searchParams = useSearchParams();
  const searchQuery = searchParams.get("search");
  return <CreateTripWizard searchQuery={searchQuery} />;
}

export default function CreateTripPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center text-sm text-slate-500">
          <LoaderCircle className="mr-2 h-4 w-4 animate-spin text-[#148f88]" />
          Loading trip builder…
        </div>
      }
    >
      <CreateTripPageContent />
    </Suspense>
  );
}
