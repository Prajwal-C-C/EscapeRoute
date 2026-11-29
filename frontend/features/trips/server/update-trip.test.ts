import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, prisma } = vi.hoisted(() => {
  const transaction = {
    trips: { findFirst: vi.fn(), updateMany: vi.fn() },
  };
  return { transaction, prisma: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma", () => ({ prisma }));

import {
  TripUpdateValidationError,
  updateTripForUser,
  validateTripUpdateInput,
} from "./update-trip";

const validInput = {
  destination_name: "Kyoto",
  origin_name: "Tokyo",
  start_date: "2026-12-10",
  end_date: "2026-12-13",
  trip_days: 4,
  travel_mode: "train",
  trip_type: "round-trip",
};

beforeEach(() => {
  vi.clearAllMocks();
  prisma.$transaction.mockImplementation(
    (callback: (tx: typeof transaction) => Promise<unknown>) => callback(transaction)
  );
  transaction.trips.findFirst.mockResolvedValue({
    id: "trip-1",
    destination_name: "Osaka",
    origin_name: "Tokyo",
  });
  transaction.trips.updateMany.mockResolvedValue({ count: 1 });
});

describe("validateTripUpdateInput", () => {
  it("accepts valid trip fields and normalizes blank origin to null", () => {
    expect(validateTripUpdateInput({ ...validInput, origin_name: "  " })).toEqual({
      ...validInput,
      origin_name: null,
    });
  });

  it("rejects invalid date order and unsupported trip types", () => {
    expect(() =>
      validateTripUpdateInput({ ...validInput, end_date: "2026-12-01" })
    ).toThrow(TripUpdateValidationError);
    expect(() =>
      validateTripUpdateInput({ ...validInput, trip_type: "multi-city" })
    ).toThrow(TripUpdateValidationError);
  });
});

describe("updateTripForUser", () => {
  it("updates only the owned trip and clears stale coordinates when the route changes", async () => {
    await expect(updateTripForUser("user-1", "trip-1", validInput)).resolves.toMatchObject({
      id: "trip-1",
    });

    expect(transaction.trips.findFirst).toHaveBeenCalledWith({
      where: { id: "trip-1", user_id: "user-1" },
      select: { id: true, destination_name: true, origin_name: true },
    });
    expect(transaction.trips.updateMany).toHaveBeenCalledWith({
      where: { id: "trip-1", user_id: "user-1" },
      data: {
        destination_name: "Kyoto",
        origin_name: "Tokyo",
        start_date: new Date("2026-12-10"),
        end_date: new Date("2026-12-13"),
        trip_days: 4,
        travel_mode: "train",
        trip_type: "round-trip",
        destination_lat: null,
        destination_lng: null,
      },
    });
  });

  it("does not update a trip that is not owned by the user", async () => {
    transaction.trips.findFirst.mockResolvedValue(null);

    await expect(updateTripForUser("user-2", "trip-1", validInput)).resolves.toBeNull();
    expect(transaction.trips.updateMany).not.toHaveBeenCalled();
  });
});
