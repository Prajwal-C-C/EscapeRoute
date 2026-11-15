import { afterEach, describe, expect, it, vi } from "vitest";
import { generateItinerary } from "./generation";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("generateItinerary", () => {
  it("reports missing configuration when generation is requested", async () => {
    vi.stubEnv("GROQ_API_KEY", "");

    await expect(generateItinerary("Create a test itinerary")).rejects.toThrow(
      "GROQ_API_KEY is missing."
    );
  });
});
