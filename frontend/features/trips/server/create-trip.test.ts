import { beforeEach, describe, expect, it, vi } from "vitest";

const { prisma, generateItinerary, geocodeGeoapifyPlace } = vi.hoisted(() => ({
  prisma: { trips: { create: vi.fn() } },
  generateItinerary: vi.fn(),
  geocodeGeoapifyPlace: vi.fn(),
}));

vi.mock("@/lib/prisma", () => ({ prisma }));
vi.mock("@/features/itinerary/server/generation", () => ({ generateItinerary }));
vi.mock("@/features/maps/providers/geoapify", () => ({ geocodeGeoapifyPlace }));

import {
  buildTripItineraryPrompt,
  createTripWithItinerary,
  TripRequestValidationError,
  validateTripCreationInput,
} from "./create-trip";

beforeEach(() => {
  vi.clearAllMocks();
  generateItinerary.mockResolvedValue("### Day 1: City highlights");
  geocodeGeoapifyPlace.mockResolvedValue({ lat: null, lng: null });
  prisma.trips.create.mockResolvedValue({ id: "trip-1" });
});

describe("trip creation service", () => {
  it("normalizes bounded trip details and string interests", () => {
    const input = validateTripCreationInput({
      destination_name: " Kyoto ",
      trip_days: 4,
      interests: ["Food", 3, "Culture"],
    });

    expect(input.destination_name).toBe("Kyoto");
    expect(input.trip_days).toBe(4);
    expect(input.interests).toEqual(["Food", "Culture"]);
  });

  it.each([
    [null, "Trip details must be sent as an object."],
    [{ destination_lat: 95 }, "destination_lat is outside the valid coordinate range."],
    [{ trip_days: 1.5 }, "trip_days must be a whole number."],
    [{ start_date: "not-a-date" }, "start_date must be a valid date."],
    [{ start_date: "2026-11-20", end_date: "2026-11-19" }, "end_date must not be before start_date."],
  ])("rejects invalid trip input %#", (input, message) => {
    expect(() => validateTripCreationInput(input)).toThrow(
      new TripRequestValidationError(message)
    );
  });

  it("builds the established itinerary prompt", () => {
    const input = validateTripCreationInput({
      destination_name: "Kyoto",
      interests: ["Food"],
    });

    expect(buildTripItineraryPrompt(input, 3)).toContain(
      "Create a practical 3-day travel itinerary for Kyoto."
    );
    expect(buildTripItineraryPrompt(input, 3)).toContain("Interests: Food.");
    expect(buildTripItineraryPrompt(input, 3)).toContain("### Day 1:");
  });

  it("creates an itinerary and stores its generated content with the trip", async () => {
    await expect(
      createTripWithItinerary("user-1", {
        destination_name: "Kyoto",
        trip_days: 3,
        interests: ["Food"],
      })
    ).resolves.toEqual({ id: "trip-1" });

    expect(generateItinerary).toHaveBeenCalledOnce();
    expect(prisma.trips.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          user_id: "user-1",
          destination_name: "Kyoto",
          trip_days: 3,
          ai_recommendations: expect.objectContaining({
            create: expect.objectContaining({
              content: { text: "### Day 1: City highlights" },
            }),
          }),
        }),
      })
    );
  });
});
