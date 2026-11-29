import { beforeEach, describe, expect, it, vi } from "vitest";

const { getServerSession, duplicateTripForUser } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  duplicateTripForUser: vi.fn(),
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/app/api/auth/[...nextauth]/auth", () => ({ authOptions: {} }));
vi.mock("@/features/trips/server/duplicate-trip", () => ({ duplicateTripForUser }));

import { POST } from "./route";

const context = { params: Promise.resolve({ tripId: "source-trip" }) };

beforeEach(() => {
  vi.clearAllMocks();
  getServerSession.mockResolvedValue({ user: { id: "user-1" } });
  duplicateTripForUser.mockResolvedValue({ id: "copy-trip" });
});

describe("POST /api/trips/[tripId]/duplicate", () => {
  it("requires authentication", async () => {
    getServerSession.mockResolvedValue(null);

    const response = await POST(new Request("http://localhost/api/trips/source-trip/duplicate"), context);

    expect(response.status).toBe(401);
    expect(duplicateTripForUser).not.toHaveBeenCalled();
  });

  it("creates a copy for the authenticated owner", async () => {
    const response = await POST(new Request("http://localhost/api/trips/source-trip/duplicate"), context);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ success: true, trip: { id: "copy-trip" } });
    expect(duplicateTripForUser).toHaveBeenCalledWith("user-1", "source-trip");
  });

  it("returns not found when the source trip is not owned", async () => {
    duplicateTripForUser.mockResolvedValue(null);

    const response = await POST(new Request("http://localhost/api/trips/source-trip/duplicate"), context);

    expect(response.status).toBe(404);
    expect(duplicateTripForUser).toHaveBeenCalledWith("user-1", "source-trip");
  });
});
