export interface DashboardTrip {
  id: string;
  destination_name: string | null;
  origin_name: string | null;
  start_date: string | null;
  end_date: string | null;
  trip_days: number | null;
  travel_mode: string | null;
  status: string | null;
  created_at: string | null;
}

export interface DashboardTripCounts {
  totalTrips: number;
  savedTrips: number;
  completedTrips: number;
}

export function normalizeTripStatus(status: string | null): string {
  return status?.trim().toLowerCase().replace(/[\s_]+/g, "-") ?? "";
}

export function isTerminalTrip(status: string | null): boolean {
  const value = normalizeTripStatus(status);
  return value === "completed" || value === "cancelled" || value === "canceled";
}

export function getTripDateKey(value: string | null): string | null {
  if (!value) return null;
  const match = value.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString().slice(0, 10);
}

export function getDashboardTripCounts(trips: DashboardTrip[]): DashboardTripCounts {
  return {
    totalTrips: trips.length,
    savedTrips: trips.filter((trip) => !isTerminalTrip(trip.status)).length,
    completedTrips: trips.filter(
      (trip) => normalizeTripStatus(trip.status) === "completed"
    ).length,
  };
}

export function getUpcomingTrips(
  trips: DashboardTrip[],
  today: string,
  limit = 5
): DashboardTrip[] {
  return trips
    .filter((trip) => {
      const start = getTripDateKey(trip.start_date);
      return Boolean(start && start >= today && !isTerminalTrip(trip.status));
    })
    .sort((left, right) => {
      return (getTripDateKey(left.start_date) ?? "").localeCompare(
        getTripDateKey(right.start_date) ?? ""
      );
    })
    .slice(0, limit);
}

export function getIncompleteTrips(trips: DashboardTrip[]): DashboardTrip[] {
  return trips
    .filter((trip) => {
      const status = normalizeTripStatus(trip.status);
      return (status === "" || status === "draft" || status === "planning") &&
        !isTerminalTrip(trip.status);
    })
    .sort((left, right) => {
      const leftCreated = left.created_at ? Date.parse(left.created_at) : 0;
      const rightCreated = right.created_at ? Date.parse(right.created_at) : 0;
      return rightCreated - leftCreated;
    });
}
