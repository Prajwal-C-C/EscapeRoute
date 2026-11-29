import { describe, expect, it } from "vitest";
import {
  getDashboardTripCounts,
  getIncompleteTrips,
  getUpcomingTrips,
  type DashboardTrip,
} from "./dashboard";

function trip(
  id: string,
  values: Partial<DashboardTrip> = {}
): DashboardTrip {
  return {
    id,
    destination_name: "Destination",
    origin_name: "Origin",
    start_date: null,
    end_date: null,
    trip_days: 1,
    travel_mode: "car",
    status: "planned",
    created_at: null,
    ...values,
  };
}

describe("dashboard trip data", () => {
  it("counts all, active saved, and completed trips without counting cancelled trips as saved", () => {
    expect(
      getDashboardTripCounts([
        trip("draft", { status: "draft" }),
        trip("planned"),
        trip("done", { status: "completed" }),
        trip("cancelled", { status: "cancelled" }),
      ])
    ).toEqual({ totalTrips: 4, savedTrips: 2, completedTrips: 1 });
  });

  it("lists only non-terminal trips starting today or later in start-date order", () => {
    const results = getUpcomingTrips(
      [
        trip("later", { start_date: "2027-04-04" }),
        trip("past", { start_date: "2026-04-01" }),
        trip("today", { start_date: "2027-04-01" }),
        trip("completed", { start_date: "2027-04-02", status: "completed" }),
        trip("cancelled", { start_date: "2027-04-03", status: "canceled" }),
        trip("undated"),
      ],
      "2027-04-01"
    );

    expect(results.map(({ id }) => id)).toEqual(["today", "later"]);
  });

  it("returns resumable drafts and planning trips newest first", () => {
    const results = getIncompleteTrips([
      trip("older", { status: "draft", created_at: "2027-01-01T10:00:00Z" }),
      trip("planned", { status: "planned", created_at: "2027-01-03T10:00:00Z" }),
      trip("newer", { status: "planning", created_at: "2027-01-02T10:00:00Z" }),
      trip("complete", { status: "completed", created_at: "2027-01-04T10:00:00Z" }),
    ]);

    expect(results.map(({ id }) => id)).toEqual(["newer", "older"]);
  });
});
