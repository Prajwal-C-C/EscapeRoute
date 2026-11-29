import { describe, expect, it } from "vitest";
import { buildTripLibraryQuery } from "./trip-library";

describe("buildTripLibraryQuery", () => {
  const today = "2026-11-29";

  it("always scopes library queries to one user and searches destination and origin", () => {
    const query = buildTripLibraryQuery(
      "user-1",
      { category: "all", search: "Kyoto", sort: "newest" },
      today
    );

    expect(query.where).toMatchObject({
      user_id: "user-1",
      AND: [
        {
          OR: [
            { destination_name: { contains: "Kyoto", mode: "insensitive" } },
            { origin_name: { contains: "Kyoto", mode: "insensitive" } },
          ],
        },
      ],
    });
    expect(query.orderBy).toEqual([{ created_at: "desc" }, { id: "desc" }]);
  });

  it("filters upcoming travel dates without returning completed or cancelled trips", () => {
    const query = buildTripLibraryQuery(
      "user-1",
      { category: "upcoming", sort: "upcoming" },
      today
    );

    expect(query.where).toMatchObject({
      user_id: "user-1",
      AND: [
        { start_date: { gt: new Date("2026-11-29T00:00:00.000Z") } },
        {
          OR: [
            { status: null },
            { status: { notIn: ["completed", "cancelled", "canceled"] } },
          ],
        },
      ],
    });
    expect(query.orderBy).toEqual([
      { start_date: { sort: "asc", nulls: "last" } },
      { created_at: "desc" },
      { id: "desc" },
    ]);
  });

  it("keeps in-progress planning trips separate from completed and cancelled trips", () => {
    const inProgress = buildTripLibraryQuery(
      "user-1",
      { category: "in-progress", sort: "newest" },
      today
    );
    const completed = buildTripLibraryQuery(
      "user-1",
      { category: "completed", sort: "newest" },
      today
    );

    expect(inProgress.where).toMatchObject({
      AND: [
        {
          OR: [
            { status: null },
            { status: { notIn: ["completed", "cancelled", "canceled"] } },
          ],
        },
        {
          OR: [
            { AND: expect.arrayContaining([{ status: { in: ["draft", "planning"] } }]) },
            {
              AND: expect.arrayContaining([
                { start_date: { lte: new Date("2026-11-29T00:00:00.000Z") } },
                { end_date: { gte: new Date("2026-11-29T00:00:00.000Z") } },
              ]),
            },
          ],
        },
      ],
    });
    expect(completed.where).toMatchObject({
      AND: expect.arrayContaining([
        {
          OR: [
            { status: null },
            { status: { notIn: ["cancelled", "canceled"] } },
          ],
        },
        {
          OR: [
            { status: "completed" },
            { end_date: { lt: new Date("2026-11-29T00:00:00.000Z") } },
          ],
        },
      ]),
    });
  });

  it("combines mode, type, and inclusive travel-start date filters", () => {
    const query = buildTripLibraryQuery(
      "user-1",
      {
        category: "all",
        travelMode: "bike",
        tripType: "round-trip",
        dateFrom: "2026-12-01",
        dateTo: "2026-12-31",
        sort: "oldest",
      },
      today
    );

    expect(query.where).toMatchObject({
      user_id: "user-1",
      AND: [
        { travel_mode: { in: ["bike", "cycle"] } },
        { trip_type: "round-trip" },
        {
          start_date: {
            gte: new Date("2026-12-01T00:00:00.000Z"),
            lte: new Date("2026-12-31T00:00:00.000Z"),
          },
        },
      ],
    });
    expect(query.orderBy).toEqual([{ created_at: "asc" }, { id: "asc" }]);
  });
});
