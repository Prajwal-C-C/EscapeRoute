import { beforeEach, describe, expect, it, vi } from "vitest";

const { transaction, prisma } = vi.hoisted(() => {
  const transaction = {
    trips: { findFirst: vi.fn(), create: vi.fn() },
  };
  return { transaction, prisma: { $transaction: vi.fn() } };
});

vi.mock("@/lib/prisma", () => ({ prisma }));

import { duplicateTripForUser } from "./duplicate-trip";

beforeEach(() => {
  vi.clearAllMocks();
  prisma.$transaction.mockImplementation(
    (callback: (tx: typeof transaction) => Promise<unknown>) => callback(transaction)
  );
  transaction.trips.findFirst.mockResolvedValue({
    id: "source-trip",
    user_id: "user-1",
    destination_name: "Kyoto",
    destination_lat: 35,
    destination_lng: 135,
    origin_name: "Tokyo",
    origin_lat: 35.6,
    origin_lng: 139.7,
    start_date: new Date("2026-12-10"),
    end_date: new Date("2026-12-13"),
    trip_days: 4,
    max_distance_per_day: null,
    travel_mode: "train",
    trip_type: "round-trip",
    interests: ["Culture"],
    ai_recommendations: [
      { recommendation_type: "itinerary", content: { text: "Day 1" }, created_at: new Date() },
    ],
  });
  transaction.trips.create.mockResolvedValue({ id: "copy-trip" });
});

describe("duplicateTripForUser", () => {
  it("creates an owned draft copy without reusing IDs or overwriting the source", async () => {
    await expect(duplicateTripForUser("user-1", "source-trip")).resolves.toEqual({
      id: "copy-trip",
    });

    expect(transaction.trips.findFirst).toHaveBeenCalledWith({
      where: { id: "source-trip", user_id: "user-1" },
      include: { ai_recommendations: { orderBy: { created_at: "desc" } } },
    });
    expect(transaction.trips.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        user_id: "user-1",
        destination_name: "Kyoto",
        status: "draft",
        interests: ["Culture"],
        ai_recommendations: {
          create: [{ recommendation_type: "itinerary", content: { text: "Day 1" } }],
        },
      }),
    });
    expect(transaction.trips.create.mock.calls[0][0].data).not.toHaveProperty("id");
  });

  it("does not duplicate a trip that belongs to another user", async () => {
    transaction.trips.findFirst.mockResolvedValue(null);

    await expect(duplicateTripForUser("user-2", "source-trip")).resolves.toBeNull();
    expect(transaction.trips.create).not.toHaveBeenCalled();
  });
});
