import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getServerSession, createTripWithItinerary, prisma } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  createTripWithItinerary: vi.fn(),
  prisma: { trips: { findMany: vi.fn() } },
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/app/api/auth/[...nextauth]/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/features/trips/server/create-trip", () => ({ createTripWithItinerary }));

import { POST } from "./route";

function createRequest(body: unknown) {
  return new NextRequest("http://localhost/api/trips", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  getServerSession.mockResolvedValue({ user: { id: "user-1" } });
  createTripWithItinerary.mockResolvedValue({ id: "trip-1" });
});

describe("POST /api/trips", () => {
  it("preserves the unauthorized response without invoking trip creation", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await POST(createRequest({ destination_name: "Kyoto" }));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(createTripWithItinerary).not.toHaveBeenCalled();
  });

  it("returns the established success response after the trip service completes", async () => {
    const body = {
      destination_name: "Kyoto",
      trip_days: 4,
      interests: ["Food", "Culture"],
    };

    const response = await POST(createRequest(body));

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ success: true, trip: { id: "trip-1" } });
    expect(createTripWithItinerary).toHaveBeenCalledWith("user-1", body);
  });
});
