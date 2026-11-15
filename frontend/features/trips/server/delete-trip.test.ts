import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, prisma } = vi.hoisted(() => {
  const transaction = {
    trips: { findFirst: vi.fn(), deleteMany: vi.fn() },
    itineraries: { findMany: vi.fn(), deleteMany: vi.fn() },
    itinerary_days: { findMany: vi.fn(), deleteMany: vi.fn() },
    day_stops: { findMany: vi.fn(), deleteMany: vi.fn() },
    route_segments: { deleteMany: vi.fn() },
    ai_recommendations: { deleteMany: vi.fn() },
  };
  return { transaction, prisma: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma", () => ({ prisma }));

import { deleteTripForUser } from "./delete-trip";

beforeEach(() => {
  vi.clearAllMocks();
  prisma.$transaction.mockImplementation(
    (callback: (tx: typeof transaction) => Promise<boolean>) => callback(transaction)
  );
  transaction.trips.findFirst.mockResolvedValue({ id: "trip-1" });
  transaction.itineraries.findMany.mockResolvedValue([{ id: "itinerary-1" }]);
  transaction.itinerary_days.findMany.mockResolvedValue([{ id: "day-1" }]);
  transaction.day_stops.findMany.mockResolvedValue([{ id: "stop-1" }]);
  transaction.trips.deleteMany.mockResolvedValue({ count: 1 });
});

describe("deleteTripForUser", () => {
  it("deletes related records in dependency order in one transaction", async () => {
    await expect(deleteTripForUser("user-1", "trip-1")).resolves.toBe(true);

    expect(prisma.$transaction).toHaveBeenCalledOnce();
    expect(transaction.trips.findFirst).toHaveBeenCalledWith({
      where: { id: "trip-1", user_id: "user-1" },
      select: { id: true },
    });
    expect(transaction.route_segments.deleteMany).toHaveBeenCalledWith({
      where: { OR: [{ from_stop: { in: ["stop-1"] } }, { to_stop: { in: ["stop-1"] } }] },
    });
    expect(transaction.day_stops.deleteMany).toHaveBeenCalled();
    expect(transaction.itinerary_days.deleteMany).toHaveBeenCalled();
    expect(transaction.itineraries.deleteMany).toHaveBeenCalled();
    expect(transaction.ai_recommendations.deleteMany).toHaveBeenCalled();
    expect(transaction.trips.deleteMany).toHaveBeenCalledWith({
      where: { id: "trip-1", user_id: "user-1" },
    });
  });

  it("does not delete anything when the trip is not owned by the user", async () => {
    transaction.trips.findFirst.mockResolvedValue(null);

    await expect(deleteTripForUser("user-2", "trip-1")).resolves.toBe(false);

    expect(transaction.itineraries.findMany).not.toHaveBeenCalled();
    expect(transaction.trips.deleteMany).not.toHaveBeenCalled();
  });

  it("skips absent itinerary descendants but still removes the trip", async () => {
    transaction.itineraries.findMany.mockResolvedValue([]);

    await expect(deleteTripForUser("user-1", "trip-1")).resolves.toBe(true);

    expect(transaction.itinerary_days.findMany).not.toHaveBeenCalled();
    expect(transaction.route_segments.deleteMany).not.toHaveBeenCalled();
    expect(transaction.ai_recommendations.deleteMany).toHaveBeenCalled();
    expect(transaction.trips.deleteMany).toHaveBeenCalled();
  });
});
