"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  AlertCircle,
  ArrowDownWideNarrow,
  ArrowRight,
  Bike,
  Bus,
  CalendarDays,
  Car,
  ChevronDown,
  Clock3,
  Compass,
  Copy,
  LoaderCircle,
  MapPin,
  Pencil,
  Plane,
  Plus,
  Search,
  Train,
  Trash2,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface Trip {
  id: string;
  destination_name: string | null;
  destination_lat: number | null;
  destination_lng: number | null;
  origin_name: string | null;
  origin_lat: number | null;
  origin_lng: number | null;
  start_date: string | null;
  end_date: string | null;
  trip_days: number | null;
  travel_mode: string | null;
  trip_type: string | null;
  status: string | null;
  created_at: string | null;
  interests: string[];
}

interface TripPageResponse {
  trips: Trip[];
  page: number;
  hasMore: boolean;
}

interface EditTripForm {
  destination: string;
  origin: string;
  startDate: string;
  endDate: string;
  travelMode: string;
  tripType: "one-way" | "round-trip";
  tripDays: number;
}

type Category = "all" | "upcoming" | "in-progress" | "completed";
type SortOrder = "newest" | "oldest" | "upcoming";

const PAGE_SIZE = 12;

const TRIP_IMAGES: Record<string, string> = {
  bali: "https://images.unsplash.com/photo-1543783207-ec64e4d95325?w=800&h=520&fit=crop&auto=format",
  kyoto: "https://images.unsplash.com/photo-1555400038-63f5ba517a47?w=800&h=520&fit=crop&auto=format",
  maldives: "https://images.unsplash.com/photo-1555993539-1732b0258235?w=800&h=520&fit=crop&auto=format",
  paris: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?w=800&h=520&fit=crop&auto=format",
  santorini: "https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800&h=520&fit=crop&auto=format",
  tokyo: "https://images.unsplash.com/photo-1540959733332-eab4deabeeaf?w=800&h=520&fit=crop&auto=format",
};

const MODE_DETAILS: Record<string, { label: string; icon: LucideIcon }> = {
  bike: { label: "Bike", icon: Bike },
  bus: { label: "Bus", icon: Bus },
  car: { label: "Car", icon: Car },
  cycle: { label: "Bike", icon: Bike },
  flight: { label: "Flight", icon: Plane },
  plane: { label: "Flight", icon: Plane },
  train: { label: "Train", icon: Train },
};

const CATEGORY_TABS: { id: Category; label: string }[] = [
  { id: "all", label: "All Trips" },
  { id: "upcoming", label: "Upcoming" },
  { id: "in-progress", label: "In Progress" },
  { id: "completed", label: "Completed" },
];

function localDateKey(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatTripDate(value: string | null): string | null {
  if (!value) return null;
  const key = value.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  if (!key) return null;
  const [year, month, day] = key.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

function getDuration(trip: Trip): number | null {
  if (typeof trip.trip_days === "number" && trip.trip_days > 0) return trip.trip_days;
  if (!trip.start_date || !trip.end_date) return null;
  const start = Date.parse(`${trip.start_date.slice(0, 10)}T00:00:00Z`);
  const end = Date.parse(`${trip.end_date.slice(0, 10)}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;
  return Math.floor((end - start) / 86_400_000) + 1;
}

function modeDetails(mode: string | null): { label: string; icon: LucideIcon | null } {
  const normalized = mode?.trim().toLowerCase() ?? "";
  return MODE_DETAILS[normalized] ?? {
    label: normalized
      ? normalized.replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase())
      : "Not selected",
    icon: null,
  };
}

function normalizedStatus(status: string | null): string {
  return status?.trim().toLowerCase().replace(/[\s_]+/g, "-") ?? "";
}

function statusStyle(status: string | null): string {
  switch (normalizedStatus(status)) {
    case "completed":
      return "bg-[#eaf7f5] text-[#147e7d]";
    case "cancelled":
    case "canceled":
      return "bg-rose-50 text-rose-700";
    case "planning":
      return "bg-[#edf8f6] text-[#147e7d]";
    default:
      return "bg-[#edf2f8] text-[#1e355c]";
  }
}

function statusLabel(status: string | null): string {
  const value = status?.trim().replace(/[-_]+/g, " ");
  return value ? value.replace(/\b\w/g, (letter) => letter.toUpperCase()) : "Draft";
}

function tripImage(destination: string | null): string | null {
  if (!destination) return null;
  const normalized = destination.toLowerCase();
  return Object.entries(TRIP_IMAGES).find(([name]) => normalized.includes(name))?.[1] ?? null;
}

function editableTravelMode(mode: string | null): string {
  const normalized = mode?.trim().toLowerCase() ?? "";
  if (normalized === "cycle") return "bike";
  if (normalized === "plane") return "flight";
  return ["car", "bike", "bus", "train", "flight"].includes(normalized)
    ? normalized
    : "car";
}

async function getErrorMessage(response: Response, fallback: string): Promise<string> {
  if (response.status === 401) return "Your sign-in session expired. Please sign in again.";
  const body: unknown = await response.json().catch(() => null);
  if (
    typeof body === "object" &&
    body !== null &&
    "error" in body &&
    typeof body.error === "string"
  ) {
    return body.error;
  }
  return fallback;
}

function buildLibraryUrl({
  page,
  category,
  search,
  travelMode,
  tripType,
  dateFrom,
  dateTo,
  sort,
}: {
  page: number;
  category: Category;
  search: string;
  travelMode: string;
  tripType: string;
  dateFrom: string;
  dateTo: string;
  sort: SortOrder;
}): string {
  const params = new URLSearchParams({
    page: String(page),
    limit: String(PAGE_SIZE),
    category,
    sort,
    today: localDateKey(),
  });
  if (search) params.set("search", search);
  if (travelMode) params.set("travelMode", travelMode);
  if (tripType) params.set("tripType", tripType);
  if (dateFrom) params.set("dateFrom", dateFrom);
  if (dateTo) params.set("dateTo", dateTo);
  return `/api/trips?${params.toString()}`;
}

function TripImage({ destination }: { destination: string | null }) {
  const [hasError, setHasError] = useState(false);
  const src = tripImage(destination);
  if (!src || hasError) {
    return (
      <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-[#1e355c] via-[#245d70] to-[#148f88]">
        <Compass aria-hidden="true" className="h-10 w-10 text-white/85" />
      </div>
    );
  }
  return (
    <Image
      alt={`${destination || "Trip"} destination`}
      className="object-cover"
      fill
      onError={() => setHasError(true)}
      sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
      src={src}
      unoptimized
    />
  );
}

function TripCard({
  trip,
  onEdit,
  onDuplicate,
  onDelete,
  isDuplicating,
}: {
  trip: Trip;
  onEdit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  isDuplicating: boolean;
}) {
  const destination = trip.destination_name?.trim() || "Untitled trip";
  const origin = trip.origin_name?.trim() || "Origin not set";
  const mode = modeDetails(trip.travel_mode);
  const ModeIcon = mode.icon;
  const startDate = formatTripDate(trip.start_date);
  const endDate = formatTripDate(trip.end_date);
  const duration = getDuration(trip);

  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative h-40 shrink-0 overflow-hidden bg-slate-100 sm:h-44">
        <TripImage destination={trip.destination_name} />
        <div className="absolute inset-0 bg-gradient-to-t from-[#10233f]/75 via-transparent to-transparent" />
        <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle(trip.status)}`}>
          {statusLabel(trip.status)}
        </span>
        <h2 className="absolute bottom-4 left-4 right-4 line-clamp-2 text-xl font-bold text-white">
          {destination}
        </h2>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="flex min-w-0 items-center gap-2 text-sm text-slate-600">
          <MapPin aria-hidden="true" className="h-4 w-4 shrink-0 text-[#148f88]" />
          <span className="min-w-0 truncate">{origin}</span>
          <ArrowRight aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#148f88]" />
          <span className="min-w-0 truncate font-medium text-[#1e355c]">{destination}</span>
        </p>

        <div className="mt-4 grid grid-cols-2 gap-x-3 gap-y-3">
          <TripDetail icon={CalendarDays} label="Travel dates">
            {startDate ?? "Dates not set"}
            {endDate && endDate !== startDate ? ` – ${endDate}` : ""}
          </TripDetail>
          <TripDetail icon={Clock3} label="Duration">
            {duration ? `${duration} day${duration === 1 ? "" : "s"}` : "Not set"}
          </TripDetail>
          <TripDetail icon={ModeIcon ?? Compass} label="Transport">
            {mode.label}
          </TripDetail>
          <TripDetail icon={ArrowRight} label="Trip type">
            {trip.trip_type?.toLowerCase().includes("round")
              ? "Round Trip"
              : trip.trip_type
                ? "One Way"
                : "Not set"}
          </TripDetail>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4 mt-4">
          <span className="text-xs text-slate-500">
            {trip.created_at
              ? `Created ${formatTripDate(trip.created_at) ?? "recently"}`
              : "Saved trip"}
          </span>
          <Link
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-[#1e355c] transition hover:bg-[#edf8f6] hover:text-[#147e7d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88]"
            href={`/itinerary/${encodeURIComponent(trip.id)}`}
          >
            View Itinerary <ArrowRight aria-hidden="true" className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-3 grid grid-cols-3 gap-2">
          <button
            aria-label={`Edit ${destination}`}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-[#1e355c] transition hover:border-[#148f88] hover:bg-[#edf8f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88]"
            onClick={onEdit}
            type="button"
          >
            <Pencil aria-hidden="true" className="h-3.5 w-3.5" /> Edit
          </button>
          <button
            aria-label={`Duplicate ${destination}`}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-[#1e355c] transition hover:border-[#148f88] hover:bg-[#edf8f6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88] disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isDuplicating}
            onClick={onDuplicate}
            type="button"
          >
            {isDuplicating
              ? <LoaderCircle aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
              : <Copy aria-hidden="true" className="h-3.5 w-3.5" />}
            Duplicate
          </button>
          <button
            aria-label={`Delete ${destination}`}
            className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 px-2 text-xs font-semibold text-rose-700 transition hover:border-rose-200 hover:bg-rose-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
            onClick={onDelete}
            type="button"
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            Delete
          </button>
        </div>
      </div>
    </article>
  );
}

function TripDetail({
  icon: Icon,
  label,
  children,
}: {
  icon: LucideIcon;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-w-0">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 flex min-w-0 items-center gap-1.5 text-xs font-medium text-slate-700">
        <Icon aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-[#148f88]" />
        <span className="min-w-0 truncate">{children}</span>
      </p>
    </div>
  );
}

function TripCardSkeleton() {
  return (
    <div aria-hidden="true" className="animate-pulse overflow-hidden rounded-2xl border border-slate-100 bg-white">
      <div className="h-40 bg-slate-100 sm:h-44" />
      <div className="space-y-4 p-5">
        <div className="h-4 w-3/4 rounded bg-slate-100" />
        <div className="h-12 rounded bg-slate-100" />
        <div className="h-10 rounded bg-slate-100" />
      </div>
    </div>
  );
}

export default function SavedTripsPage() {
  const [trips, setTrips] = useState<Trip[]>([]);
  const [category, setCategory] = useState<Category>("all");
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [travelMode, setTravelMode] = useState("");
  const [tripType, setTripType] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sort, setSort] = useState<SortOrder>("newest");
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const [actionError, setActionError] = useState("");
  const [notice, setNotice] = useState("");
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [editingTrip, setEditingTrip] = useState<Trip | null>(null);
  const [editForm, setEditForm] = useState<EditTripForm | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);
  const [deletingTrip, setDeletingTrip] = useState<Trip | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [duplicatingId, setDuplicatingId] = useState<string | null>(null);
  const loadMoreController = useRef<AbortController | null>(null);

  useEffect(() => {
    const timerId = window.setTimeout(() => setSearch(searchDraft.trim()), 250);
    return () => window.clearTimeout(timerId);
  }, [searchDraft]);

  const currentFilters = useMemo(
    () => ({ category, search, travelMode, tripType, dateFrom, dateTo, sort }),
    [category, search, travelMode, tripType, dateFrom, dateTo, sort]
  );

  const loadFirstPage = useCallback(async (signal: AbortSignal) => {
    setIsLoading(true);
    setError("");
    setTrips([]);
    if (dateFrom && dateTo && dateTo < dateFrom) {
      setHasMore(false);
      setPage(1);
      setIsLoading(false);
      return;
    }
    try {
      const response = await fetch(buildLibraryUrl({ ...currentFilters, page: 1 }), {
        cache: "no-store",
        signal,
      });
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, "Failed to load your trips."));
      }
      const payload: unknown = await response.json();
      if (
        typeof payload !== "object" ||
        payload === null ||
        !("trips" in payload) ||
        !Array.isArray(payload.trips) ||
        !("hasMore" in payload) ||
        typeof payload.hasMore !== "boolean"
      ) {
        throw new Error("The trips response was not in the expected format.");
      }
      setTrips(payload.trips as Trip[]);
      setHasMore(payload.hasMore);
      setPage(1);
    } catch (cause) {
      if (signal.aborted) return;
      console.error("Saved trips could not be loaded:", cause);
      setError(cause instanceof Error ? cause.message : "Failed to load your trips.");
    } finally {
      if (!signal.aborted) setIsLoading(false);
    }
  }, [currentFilters, dateFrom, dateTo]);

  useEffect(() => {
    const controller = new AbortController();
    loadMoreController.current?.abort();
    loadMoreController.current = null;
    const timeoutId = window.setTimeout(() => {
      void loadFirstPage(controller.signal);
    }, 0);
    return () => {
      window.clearTimeout(timeoutId);
      controller.abort();
    };
  }, [loadFirstPage, refreshVersion]);

  const loadMore = async () => {
    if (isLoadingMore || !hasMore) return;
    const nextPage = page + 1;
    const controller = new AbortController();
    loadMoreController.current?.abort();
    loadMoreController.current = controller;
    setIsLoadingMore(true);
    setActionError("");
    try {
      const response = await fetch(buildLibraryUrl({ ...currentFilters, page: nextPage }), {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, "Could not load more trips."));
      }
      const payload: TripPageResponse = await response.json();
      if (!Array.isArray(payload.trips) || typeof payload.hasMore !== "boolean") {
        throw new Error("The trips response was not in the expected format.");
      }
      setTrips((current) => [...current, ...payload.trips]);
      setHasMore(payload.hasMore);
      setPage(nextPage);
    } catch (cause) {
      if (controller.signal.aborted) return;
      console.error("More saved trips could not be loaded:", cause);
      setActionError(cause instanceof Error ? cause.message : "Could not load more trips.");
    } finally {
      if (loadMoreController.current === controller || loadMoreController.current === null) {
        if (loadMoreController.current === controller) {
          loadMoreController.current = null;
        }
        setIsLoadingMore(false);
      }
    }
  };

  const clearFilters = () => {
    setSearchDraft("");
    setSearch("");
    setCategory("all");
    setTravelMode("");
    setTripType("");
    setDateFrom("");
    setDateTo("");
    setSort("newest");
  };

  const editTrip = (trip: Trip) => {
    setActionError("");
    setNotice("");
    setEditingTrip(trip);
    setEditForm({
      destination: trip.destination_name ?? "",
      origin: trip.origin_name ?? "",
      startDate: trip.start_date?.slice(0, 10) ?? "",
      endDate: trip.end_date?.slice(0, 10) ?? "",
      travelMode: editableTravelMode(trip.travel_mode),
      tripType: trip.trip_type?.toLowerCase().includes("round") ? "round-trip" : "one-way",
      tripDays: trip.trip_days && trip.trip_days > 0 ? trip.trip_days : 1,
    });
  };

  const saveEdit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTrip || !editForm || isSavingEdit) return;
    setIsSavingEdit(true);
    setActionError("");
    try {
      const days = editForm.startDate && editForm.endDate
        ? Math.floor(
            (Date.parse(`${editForm.endDate}T00:00:00Z`) -
              Date.parse(`${editForm.startDate}T00:00:00Z`)) /
              86_400_000
          ) + 1
        : editForm.startDate || editForm.endDate
          ? 1
          : editForm.tripDays;
      const response = await fetch(`/api/trips/${encodeURIComponent(editingTrip.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destination_name: editForm.destination,
          origin_name: editForm.origin.trim() || null,
          start_date: editForm.startDate || null,
          end_date: editForm.endDate || null,
          trip_days: days,
          travel_mode: editForm.travelMode,
          trip_type: editForm.tripType,
        }),
      });
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, "Could not save your trip changes."));
      }
      setEditingTrip(null);
      setEditForm(null);
      setNotice("Trip details updated. Your saved AI itinerary remains unchanged.");
      setRefreshVersion((version) => version + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not save your trip changes.");
    } finally {
      setIsSavingEdit(false);
    }
  };

  const duplicateTrip = async (trip: Trip) => {
    if (duplicatingId) return;
    setDuplicatingId(trip.id);
    setActionError("");
    setNotice("");
    try {
      const response = await fetch(`/api/trips/${encodeURIComponent(trip.id)}/duplicate`, {
        method: "POST",
      });
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, "Could not duplicate this trip."));
      }
      setNotice(`A draft copy of “${trip.destination_name || "this trip"}” was created.`);
      setRefreshVersion((version) => version + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not duplicate this trip.");
    } finally {
      setDuplicatingId(null);
    }
  };

  const deleteTrip = async () => {
    if (!deletingTrip || isDeleting) return;
    setIsDeleting(true);
    setActionError("");
    try {
      const response = await fetch(`/api/trips/${encodeURIComponent(deletingTrip.id)}`, {
        method: "DELETE",
      });
      if (!response.ok) {
        throw new Error(await getErrorMessage(response, "Could not delete this trip."));
      }
      setNotice(`“${deletingTrip.destination_name || "Trip"}” was deleted.`);
      setDeletingTrip(null);
      setRefreshVersion((version) => version + 1);
    } catch (cause) {
      setActionError(cause instanceof Error ? cause.message : "Could not delete this trip.");
    } finally {
      setIsDeleting(false);
    }
  };

  const additionalFiltersActive = Boolean(
    search || travelMode || tripType || dateFrom || dateTo
  );
  const dateOrderInvalid = Boolean(dateFrom && dateTo && dateTo < dateFrom);
  const filteredEmptyState = !isLoading && !error && trips.length === 0 && !dateOrderInvalid;
  const editDateOrderInvalid = Boolean(
    editForm?.startDate && editForm.endDate && editForm.endDate < editForm.startDate
  );

  const editDuration = editForm
    ? editForm.startDate && editForm.endDate && !editDateOrderInvalid
      ? Math.floor(
          (Date.parse(`${editForm.endDate}T00:00:00Z`) -
            Date.parse(`${editForm.startDate}T00:00:00Z`)) /
            86_400_000
        ) + 1
      : editForm.startDate || editForm.endDate
        ? 1
        : editForm.tripDays
    : null;

  return (
    <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6 sm:py-7 lg:px-8 lg:py-8">
      <header className="mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#1e355c] sm:text-3xl">
            My Saved Trips
          </h1>
          <p className="mt-1.5 text-sm text-slate-600 sm:text-base">
            All your travel plans, organised in one place.
          </p>
        </div>
        <Link
          className="inline-flex min-h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl bg-[#1e355c] px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#148f88] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88] focus-visible:ring-offset-2 sm:self-auto"
          href="/create-trip"
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          Create New Trip
        </Link>
      </header>

      {(notice || actionError) && (
        <div
          className={`mb-5 flex items-start justify-between gap-3 rounded-xl border px-4 py-3 text-sm ${
            actionError
              ? "border-rose-200 bg-rose-50 text-rose-800"
              : "border-[#cfe6e2] bg-[#edf8f6] text-[#1e5f5d]"
          }`}
          role={actionError ? "alert" : "status"}
        >
          <span>{actionError || notice}</span>
          <button
            aria-label="Dismiss message"
            className="shrink-0 rounded p-0.5 hover:bg-black/5"
            onClick={() => {
              setActionError("");
              setNotice("");
            }}
            type="button"
          >
            <X aria-hidden="true" className="h-4 w-4" />
          </button>
        </div>
      )}

      <section aria-label="Search and filter trips" className="mb-6 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row">
          <label className="relative block min-w-0 flex-1">
            <span className="sr-only">Search trips by destination or origin</span>
            <Search aria-hidden="true" className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-3 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
              onChange={(event) => setSearchDraft(event.target.value)}
              placeholder="Search destination or origin"
              type="search"
              value={searchDraft}
            />
          </label>
          <label className="relative">
            <span className="sr-only">Sort trips</span>
            <ArrowDownWideNarrow aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#148f88]" />
            <select
              className="h-11 w-full appearance-none rounded-xl border border-slate-200 bg-white pl-9 pr-9 text-sm text-slate-700 outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15 sm:w-56"
              onChange={(event) => setSort(event.target.value as SortOrder)}
              value={sort}
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="upcoming">Upcoming travel date</option>
            </select>
            <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          </label>
        </div>

        <div className="mt-4 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:overflow-visible sm:px-0">
          <div aria-label="Trip categories" className="flex min-w-max gap-2" role="group">
            {CATEGORY_TABS.map((tab) => (
              <button
                aria-pressed={category === tab.id}
                className={`min-h-10 rounded-xl px-4 text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#148f88] ${
                  category === tab.id
                    ? "bg-[#1e355c] text-white shadow-sm"
                    : "bg-slate-100 text-slate-600 hover:bg-[#edf8f6] hover:text-[#1e355c]"
                }`}
                key={tab.id}
                onClick={() => setCategory(tab.id)}
                type="button"
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="relative">
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Transportation</span>
            <select
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
              onChange={(event) => setTravelMode(event.target.value)}
              value={travelMode}
            >
              <option value="">All modes</option>
              <option value="car">Car</option>
              <option value="bike">Bike</option>
              <option value="bus">Bus</option>
              <option value="train">Train</option>
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Trip type</span>
            <select
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
              onChange={(event) => setTripType(event.target.value)}
              value={tripType}
            >
              <option value="">All trip types</option>
              <option value="one-way">One Way</option>
              <option value="round-trip">Round Trip</option>
            </select>
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Travel starts from</span>
            <input
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-700 outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
              onChange={(event) => setDateFrom(event.target.value)}
              type="date"
              value={dateFrom}
            />
          </label>
          <label>
            <span className="mb-1.5 block text-xs font-semibold text-slate-600">Travel starts to</span>
            <input
              className="h-10 w-full rounded-lg border border-slate-200 px-3 text-sm text-slate-700 outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
              min={dateFrom || undefined}
              onChange={(event) => setDateTo(event.target.value)}
              type="date"
              value={dateTo}
            />
          </label>
        </div>
        {dateOrderInvalid && (
          <p className="mt-2 text-xs text-rose-700" role="alert">
            The end of the travel-date filter must be on or after the start.
          </p>
        )}
      </section>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#1e355c]">
            {CATEGORY_TABS.find((tab) => tab.id === category)?.label}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {category === "in-progress"
              ? "Trips being planned or currently underway"
              : category === "completed"
                ? "Trips marked complete or with travel dates in the past"
                : category === "upcoming"
                  ? "Trips with future travel dates"
                  : "Your personal travel library"}
          </p>
        </div>
        {additionalFiltersActive && (
          <button
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2 text-sm font-semibold text-[#1e355c] hover:bg-[#edf8f6] hover:text-[#147e7d]"
            onClick={clearFilters}
            type="button"
          >
            <X aria-hidden="true" className="h-4 w-4" />
            Clear filters
          </button>
        )}
      </div>

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-5 text-center" role="alert">
          <AlertCircle aria-hidden="true" className="mx-auto h-8 w-8 text-rose-600" />
          <h3 className="mt-3 font-semibold text-[#1e355c]">Trips could not be loaded</h3>
          <p className="mt-1 text-sm text-rose-800">{error}</p>
          <button
            className="mt-4 rounded-lg bg-[#1e355c] px-4 py-2 text-sm font-semibold text-white hover:bg-[#148f88]"
            onClick={() => setRefreshVersion((version) => version + 1)}
            type="button"
          >
            Try again
          </button>
        </div>
      )}

      {!error && isLoading && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 6 }, (_, index) => <TripCardSkeleton key={index} />)}
        </div>
      )}

      {filteredEmptyState && !additionalFiltersActive && category === "all" && (
        <div className="rounded-2xl border border-dashed border-[#cbdcde] bg-white px-5 py-12 text-center sm:py-16">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#edf8f6] text-[#148f88]">
            <Compass aria-hidden="true" className="h-8 w-8" />
          </span>
          <h3 className="mt-4 text-lg font-bold text-[#1e355c]">No trips yet</h3>
          <p className="mt-2 text-sm text-slate-600">Your travel adventures will appear here.</p>
          <Link
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#1e355c] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#148f88]"
            href="/create-trip"
          >
            <Plus aria-hidden="true" className="h-4 w-4" />
            Create Your First Trip
          </Link>
        </div>
      )}

      {filteredEmptyState && category !== "all" && !additionalFiltersActive && (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center">
          <CalendarDays aria-hidden="true" className="mx-auto h-9 w-9 text-[#148f88]" />
          <h3 className="mt-3 font-semibold text-[#1e355c]">
            {category === "upcoming"
              ? "No upcoming trips"
              : category === "in-progress"
                ? "No trips in progress"
                : "No completed trips"}
          </h3>
          <p className="mx-auto mt-1 max-w-md text-sm text-slate-600">
            {category === "upcoming"
              ? "Plan your next journey and it will appear here."
              : category === "in-progress"
                ? "Trips being planned or taking place will show up here."
                : "Your completed journeys will be collected here. Ready to plan another?"}
          </p>
          {category === "completed" && (
            <Link
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-[#1e355c] hover:text-[#147e7d]"
              href="/discover"
            >
              Explore destinations <ArrowRight aria-hidden="true" className="h-4 w-4" />
            </Link>
          )}
        </div>
      )}

      {filteredEmptyState && (additionalFiltersActive || category === "all") && additionalFiltersActive && (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-10 text-center">
          <Search aria-hidden="true" className="mx-auto h-9 w-9 text-[#148f88]" />
          <h3 className="mt-3 font-semibold text-[#1e355c]">No trips found matching your search.</h3>
          <p className="mt-1 text-sm text-slate-600">Try another destination, origin, or filter.</p>
          <button
            className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-4 text-sm font-semibold text-[#1e355c] hover:bg-[#edf8f6]"
            onClick={clearFilters}
            type="button"
          >
            <X aria-hidden="true" className="h-4 w-4" />
            Clear search and filters
          </button>
        </div>
      )}

      {!isLoading && trips.length > 0 && (
        <div aria-busy={isLoadingMore} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {trips.map((trip) => (
            <TripCard
              isDuplicating={duplicatingId === trip.id}
              key={trip.id}
              onDelete={() => setDeletingTrip(trip)}
              onDuplicate={() => void duplicateTrip(trip)}
              onEdit={() => editTrip(trip)}
              trip={trip}
            />
          ))}
        </div>
      )}

      {hasMore && !isLoading && (
        <div className="mt-7 flex justify-center">
          <button
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#cbdcde] bg-white px-5 text-sm font-semibold text-[#1e355c] transition hover:border-[#148f88] hover:bg-[#edf8f6] disabled:cursor-wait disabled:opacity-60"
            disabled={isLoadingMore}
            onClick={() => void loadMore()}
            type="button"
          >
            {isLoadingMore && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}
            {isLoadingMore ? "Loading trips…" : "Load More Trips"}
          </button>
        </div>
      )}

      {editingTrip && editForm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#10233f]/55 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget && !isSavingEdit) {
              setEditingTrip(null);
              setEditForm(null);
            }
          }}
        >
          <section
            aria-labelledby="edit-trip-title"
            aria-modal="true"
            className="my-auto w-full max-w-xl rounded-2xl bg-white p-5 shadow-2xl sm:p-7"
            role="dialog"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-[#1e355c]" id="edit-trip-title">Edit Trip</h2>
                <p className="mt-1 text-sm text-slate-500">Update the saved trip details.</p>
              </div>
              <button
                aria-label="Close edit trip dialog"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                disabled={isSavingEdit}
                onClick={() => {
                  setEditingTrip(null);
                  setEditForm(null);
                }}
                type="button"
              >
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={(event) => void saveEdit(event)}>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">Destination</span>
                <input
                  autoFocus
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
                  maxLength={255}
                  onChange={(event) => setEditForm({ ...editForm, destination: event.target.value })}
                  required
                  value={editForm.destination}
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold text-slate-700">Origin</span>
                <input
                  className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
                  maxLength={255}
                  onChange={(event) => setEditForm({ ...editForm, origin: event.target.value })}
                  value={editForm.origin}
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700">Start date</span>
                  <input
                    className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
                    onChange={(event) => setEditForm({ ...editForm, startDate: event.target.value })}
                    type="date"
                    value={editForm.startDate}
                  />
                </label>
                <label>
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700">End date</span>
                  <input
                    className="h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
                    min={editForm.startDate || undefined}
                    onChange={(event) => setEditForm({ ...editForm, endDate: event.target.value })}
                    type="date"
                    value={editForm.endDate}
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label>
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700">Transportation</span>
                  <select
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
                    onChange={(event) => setEditForm({ ...editForm, travelMode: event.target.value })}
                    value={editForm.travelMode}
                  >
                    <option value="car">Car</option>
                    <option value="bike">Bike</option>
                    <option value="bus">Bus</option>
                    <option value="train">Train</option>
                    {editForm.travelMode === "flight" && <option value="flight">Flight</option>}
                  </select>
                </label>
                <label>
                  <span className="mb-1.5 block text-sm font-semibold text-slate-700">Trip type</span>
                  <select
                    className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#148f88] focus:ring-2 focus:ring-[#148f88]/15"
                    onChange={(event) =>
                      setEditForm({
                        ...editForm,
                        tripType: event.target.value as EditTripForm["tripType"],
                      })
                    }
                    value={editForm.tripType}
                  >
                    <option value="one-way">One Way</option>
                    <option value="round-trip">Round Trip</option>
                  </select>
                </label>
              </div>
              <p className="text-xs text-slate-500">
                {editDuration} day trip
                . The existing AI itinerary is not regenerated when trip details change.
              </p>
              <div className="flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 sm:flex-row sm:justify-end">
                <button
                  className="min-h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                  disabled={isSavingEdit}
                  onClick={() => {
                    setEditingTrip(null);
                    setEditForm(null);
                  }}
                  type="button"
                >
                  Cancel
                </button>
                <button
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-[#1e355c] px-4 text-sm font-semibold text-white hover:bg-[#148f88] disabled:cursor-wait disabled:opacity-60"
                  disabled={isSavingEdit || editDateOrderInvalid}
                  type="submit"
                >
                  {isSavingEdit && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </section>
        </div>
      )}

      {deletingTrip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#10233f]/55 p-4">
          <section
            aria-labelledby="delete-trip-title"
            aria-modal="true"
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl sm:p-6"
            role="alertdialog"
          >
            <span className="flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700">
              <Trash2 aria-hidden="true" className="h-5 w-5" />
            </span>
            <h2 className="mt-4 text-lg font-bold text-[#1e355c]" id="delete-trip-title">
              Delete “{deletingTrip.destination_name || "Untitled trip"}”?
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              This permanently removes the trip and its saved itinerary. This action cannot be undone.
            </p>
            <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <button
                className="min-h-10 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                disabled={isDeleting}
                onClick={() => setDeletingTrip(null)}
                type="button"
              >
                Keep Trip
              </button>
              <button
                className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-rose-700 px-4 text-sm font-semibold text-white hover:bg-rose-800 disabled:cursor-wait disabled:opacity-60"
                disabled={isDeleting}
                onClick={() => void deleteTrip()}
                type="button"
              >
                {isDeleting && <LoaderCircle aria-hidden="true" className="h-4 w-4 animate-spin" />}
                Delete Trip
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
