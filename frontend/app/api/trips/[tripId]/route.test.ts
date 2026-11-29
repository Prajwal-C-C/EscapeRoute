import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getServerSession, deleteTripForUser, updateTripForUser, prisma } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  deleteTripForUser: vi.fn(),
  updateTripForUser: vi.fn(),
  prisma: { trips: { findFirst: vi.fn() } },
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/app/api/auth/[...nextauth]/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/features/trips/server/delete-trip", () => ({ deleteTripForUser }));
vi.mock("@/features/trips/server/update-trip", () => ({
  TripUpdateValidationError: class TripUpdateValidationError extends Error {},
  updateTripForUser,
}));

import { DELETE, PATCH } from "./route";

const context = { params: Promise.resolve({ tripId: "trip-1" }) };
const request = new NextRequest("http://localhost/api/trips/trip-1", { method: "DELETE" });
const patchBody = {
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
  getServerSession.mockResolvedValue({ user: { id: "user-1" } });
  deleteTripForUser.mockResolvedValue(true);
  updateTripForUser.mockResolvedValue({ id: "trip-1", destination_name: "Kyoto" });
});

describe("DELETE /api/trips/[tripId]", () => {
  it("requires authentication", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await DELETE(request, context);

    expect(response.status).toBe(401);
    expect(deleteTripForUser).not.toHaveBeenCalled();
  });

  describe("PATCH /api/trips/[tripId]", () => {
    it("requires authentication and does not call the update service", async () => {
      getServerSession.mockResolvedValue(null);

      const response = await PATCH(
        new NextRequest("http://localhost/api/trips/trip-1", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(patchBody),
        }),
        context
      );

      expect(response.status).toBe(401);
      expect(updateTripForUser).not.toHaveBeenCalled();
    });

    it("updates only the current user's trip", async () => {
      const response = await PATCH(
        new NextRequest("http://localhost/api/trips/trip-1", {
          method: "PATCH",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(patchBody),
        }),
        context
      );

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({
        success: true,
        trip: { id: "trip-1", destination_name: "Kyoto" },
      });
      expect(updateTripForUser).toHaveBeenCalledWith("user-1", "trip-1", patchBody);
    });
  });

  it("returns not found for a trip the user does not own", async () => {
    deleteTripForUser.mockResolvedValue(false);

    const response = await DELETE(request, context);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Trip not found or unauthorized" });
    expect(deleteTripForUser).toHaveBeenCalledWith("user-1", "trip-1");
  });

  it("preserves the successful deletion response", async () => {
    const response = await DELETE(request, context);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      success: true,
      message: "Trip deleted successfully",
    });
  });
});
