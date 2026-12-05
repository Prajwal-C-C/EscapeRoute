import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const { getServerSession, prisma } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  prisma: {
    user: {
      findUnique: vi.fn(),
      update: vi.fn(),
    },
    user_preferences: {
      findFirst: vi.fn(),
      update: vi.fn(),
      create: vi.fn(),
    },
  },
}));

vi.mock("next-auth/next", () => ({ getServerSession }));
vi.mock("@/app/api/auth/[...nextauth]/auth", () => ({ authOptions: {} }));
vi.mock("@/lib/prisma", () => ({ prisma }));

import { GET, PATCH } from "./route";

const account = {
  name: "Alex Traveler",
  username: "alex",
  email: "alex@example.com",
  created_at: new Date("2025-01-01T00:00:00.000Z"),
  password: "hashed-password-that-must-not-be-returned",
  accounts: [{ provider: "google" }],
  user_preferences: [{ travel_style: "car" }],
};

function createRequest(body: unknown) {
  return new NextRequest("http://localhost/api/settings", {
    method: "PATCH",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  getServerSession.mockResolvedValue({ user: { id: "user-1" } });
  prisma.user.findUnique.mockResolvedValue(account);
  prisma.user.update.mockResolvedValue({ name: "Alex Traveler" });
  prisma.user_preferences.findFirst.mockResolvedValue({ id: "preferences-1" });
  prisma.user_preferences.update.mockResolvedValue({ travel_style: "bike" });
  prisma.user_preferences.create.mockResolvedValue({ travel_style: "bike" });
});

describe("/api/settings", () => {
  it("requires authentication for reads and updates", async () => {
    getServerSession.mockResolvedValue(null);

    expect((await GET()).status).toBe(401);
    expect((await PATCH(createRequest({ name: "Alex" }))).status).toBe(401);
    expect(prisma.user.findUnique).not.toHaveBeenCalled();
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("returns only the current user's safe account details", async () => {
    const response = await GET();
    const result = await response.json();

    expect(response.status).toBe(200);
    expect(prisma.user.findUnique).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: "user-1" } }),
    );
    expect(result.account.authenticationMethods).toEqual(["Email and password", "Google"]);
    expect(result.account.email).toBe("alex@example.com");
    expect(JSON.stringify(result)).not.toContain("hashed-password");
  });

  it("updates only the authenticated user's validated fields", async () => {
    const response = await PATCH(createRequest({
      name: " Alex Updated ",
      defaultTravelMode: "bike",
    }));

    expect(response.status).toBe(200);
    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: "user-1" },
        data: { name: "Alex Updated" },
      }),
    );
    expect(prisma.user_preferences.findFirst).toHaveBeenCalledWith({
      where: { user_id: "user-1" },
      orderBy: { created_at: "desc" },
      select: { id: true },
    });
    expect(prisma.user_preferences.update).toHaveBeenCalledWith({
      where: { id: "preferences-1" },
      data: { travel_style: "bike" },
    });
  });

  it("rejects invalid values and attempts to choose another user", async () => {
    expect((await PATCH(createRequest({ defaultTravelMode: "fly" }))).status).toBe(400);
    expect((await PATCH(createRequest({ userId: "user-2", name: "Alex" }))).status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });

  it("creates a preference row when the user has not saved preferences before", async () => {
    prisma.user_preferences.findFirst.mockResolvedValue(null);

    const response = await PATCH(createRequest({ defaultTravelMode: "train" }));

    expect(response.status).toBe(200);
    expect(prisma.user_preferences.create).toHaveBeenCalledWith({
      data: {
        user_id: "user-1",
        preferred_foods: [],
        preferred_categories: [],
        travel_style: "train",
      },
    });
  });

  it("rejects malformed JSON", async () => {
    const response = await PATCH(new NextRequest("http://localhost/api/settings", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: "{invalid",
    }));

    expect(response.status).toBe(400);
    expect(prisma.user.update).not.toHaveBeenCalled();
  });
});
