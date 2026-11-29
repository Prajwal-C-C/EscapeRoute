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

import { GET, POST } from "./route";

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
  prisma.trips.findMany.mockResolvedValue([]);
});

describe("GET /api/trips", () => {
  it("returns all trips scoped to the authenticated user for existing clients", async () => {
    prisma.trips.findMany.mockResolvedValue([{ id: "trip-1" }]);

    const response = await GET(new NextRequest("http://localhost/api/trips"));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([{ id: "trip-1" }]);
    expect(prisma.trips.findMany).toHaveBeenCalledWith({
      where: { user_id: "user-1" },
      orderBy: { created_at: "desc" },
    });
  });

  it("applies authenticated query filters and returns a bounded page", async () => {
    prisma.trips.findMany.mockResolvedValue([{ id: "trip-1" }, { id: "trip-2" }]);
    const response = await GET(new NextRequest(
      "http://localhost/api/trips?page=1&limit=1&category=upcoming&search=Kyoto&travelMode=bike&tripType=round-trip&today=2026-11-29"
    ));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      trips: [{ id: "trip-1" }],
      page: 1,
      hasMore: true,
    });
    expect(prisma.trips.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ user_id: "user-1" }),
      skip: 0,
      take: 2,
    }));
    expect(prisma.trips.findMany.mock.calls[0][0].where.AND).toHaveLength(5);
  });

  it("rejects malformed or out-of-range pagination and keeps the query user-scoped", async () => {
    const response = await GET(new NextRequest("http://localhost/api/trips?page=0&limit=12"));

    expect(response.status).toBe(400);
    expect(prisma.trips.findMany).not.toHaveBeenCalled();
  });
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
