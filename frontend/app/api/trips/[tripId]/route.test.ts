import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getServerSession, deleteTripForUser, prisma } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  deleteTripForUser: vi.fn(),
  prisma: { trips: { findFirst: vi.fn() } },
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/app/api/auth/[...nextauth]/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/features/trips/server/delete-trip", () => ({ deleteTripForUser }));

import { DELETE } from "./route";

const context = { params: Promise.resolve({ tripId: "trip-1" }) };
const request = new NextRequest("http://localhost/api/trips/trip-1", { method: "DELETE" });

beforeEach(() => {
  vi.clearAllMocks();
  getServerSession.mockResolvedValue({ user: { id: "user-1" } });
  deleteTripForUser.mockResolvedValue(true);
});

describe("DELETE /api/trips/[tripId]", () => {
  it("requires authentication", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await DELETE(request, context);

    expect(response.status).toBe(401);
    expect(deleteTripForUser).not.toHaveBeenCalled();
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
