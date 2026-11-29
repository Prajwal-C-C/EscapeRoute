import { Prisma } from "@prisma/client";

export type TripLibraryCategory = "all" | "upcoming" | "in-progress" | "completed";
export type TripLibrarySort = "newest" | "oldest" | "upcoming";
export type TripLibraryTravelMode = "car" | "bike" | "bus" | "train";
export type TripLibraryTripType = "one-way" | "round-trip";

export interface TripLibraryFilters {
  search?: string;
  category: TripLibraryCategory;
  travelMode?: TripLibraryTravelMode;
  tripType?: TripLibraryTripType;
  dateFrom?: string;
  dateTo?: string;
  sort: TripLibrarySort;
}

const TERMINAL_STATUSES = ["completed", "cancelled", "canceled"];
const CANCELLED_STATUSES = ["cancelled", "canceled"];
const INCOMPLETE_STATUSES = ["draft", "planning"];

function dateValue(value: string): Date {
  return new Date(`${value}T00:00:00.000Z`);
}

export function buildTripLibraryQuery(
  userId: string,
  filters: TripLibraryFilters,
  today: string
): {
  where: Prisma.tripsWhereInput;
  orderBy: Prisma.tripsOrderByWithRelationInput[];
} {
  const clauses: Prisma.tripsWhereInput[] = [];

  if (filters.search) {
    clauses.push({
      OR: [
        { destination_name: { contains: filters.search, mode: "insensitive" } },
        { origin_name: { contains: filters.search, mode: "insensitive" } },
      ],
    });
  }

  if (filters.category === "upcoming") {
    clauses.push(
      { start_date: { gt: dateValue(today) } },
      {
        OR: [
          { status: null },
          { status: { notIn: TERMINAL_STATUSES } },
        ],
      }
    );
  } else if (filters.category === "in-progress") {
    clauses.push(
      {
        OR: [
          { status: null },
          { status: { notIn: TERMINAL_STATUSES } },
        ],
      },
      {
        OR: [
          {
            AND: [
              { status: { in: INCOMPLETE_STATUSES } },
              {
                OR: [
                  { start_date: null },
                  { start_date: { lte: dateValue(today) } },
                ],
              },
              {
                OR: [
                  { end_date: null },
                  { end_date: { gte: dateValue(today) } },
                ],
              },
            ],
          },
          {
            AND: [
              { start_date: { lte: dateValue(today) } },
              { end_date: { gte: dateValue(today) } },
            ],
          },
        ],
      }
    );
  } else if (filters.category === "completed") {
    clauses.push(
      {
        OR: [
          { status: null },
          { status: { notIn: CANCELLED_STATUSES } },
        ],
      },
      {
        OR: [
          { status: "completed" },
          { end_date: { lt: dateValue(today) } },
        ],
      }
    );
  }

  if (filters.travelMode) {
    clauses.push({
      travel_mode: filters.travelMode === "bike"
        ? { in: ["bike", "cycle"] }
        : filters.travelMode,
    });
  }

  if (filters.tripType) {
    clauses.push({ trip_type: filters.tripType });
  }

  if (filters.dateFrom || filters.dateTo) {
    clauses.push({
      start_date: {
        ...(filters.dateFrom ? { gte: dateValue(filters.dateFrom) } : {}),
        ...(filters.dateTo ? { lte: dateValue(filters.dateTo) } : {}),
      },
    });
  }

  const orderBy: Prisma.tripsOrderByWithRelationInput[] =
    filters.sort === "oldest"
      ? [{ created_at: "asc" }, { id: "asc" }]
      : filters.sort === "upcoming"
        ? [{ start_date: { sort: "asc", nulls: "last" } }, { created_at: "desc" }, { id: "desc" }]
        : [{ created_at: "desc" }, { id: "desc" }];

  return {
    where: {
      user_id: userId,
      ...(clauses.length > 0 ? { AND: clauses } : {}),
    },
    orderBy,
  };
}
