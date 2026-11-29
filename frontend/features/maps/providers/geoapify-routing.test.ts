import { afterEach, describe, expect, it, vi } from "vitest";
import { getGeoapifyRouteEstimate } from "./geoapify-routing";
import type { Location } from "../types";

const origin: Location = {
  id: "origin",
  name: "Hubli",
  country: "India",
  lat: 15.36,
  lng: 75.12,
};
const destination: Location = {
  id: "destination",
  name: "Bengaluru",
  country: "India",
  lat: 12.97,
  lng: 77.59,
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Geoapify route estimates", () => {
  it.each([
    ["car", "drive"],
    ["bike", "bicycle"],
    ["bus", "transit"],
    ["train", "transit"],
  ] as const)("uses the %s routing mode", async (mode, expectedMode) => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: [{ distance: 12500, distance_units: "Meters", time: 3600 }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      getGeoapifyRouteEstimate(origin, destination, mode, "one-way", "test-key")
    ).resolves.toEqual({ distanceKm: 12.5, durationMinutes: 60 });

    const requestUrl = new URL(fetchMock.mock.calls[0][0] as URL);
    expect(requestUrl.searchParams.get("mode")).toBe(expectedMode);
    expect(requestUrl.searchParams.get("waypoints")).toBe("15.36,75.12|12.97,77.59");
  });

  it("includes the return route for round trips", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: [{ distance: 20000, time: 7200 }] }),
    });
    vi.stubGlobal("fetch", fetchMock);

    await getGeoapifyRouteEstimate(origin, destination, "car", "round-trip", "test-key");

    const requestUrl = new URL(fetchMock.mock.calls[0][0] as URL);
    expect(requestUrl.searchParams.get("waypoints")).toBe(
      "15.36,75.12|12.97,77.59|15.36,75.12"
    );
  });

  it("reports missing configuration and unusable provider responses", async () => {
    await expect(
      getGeoapifyRouteEstimate(origin, destination, "car", "one-way", undefined)
    ).rejects.toThrow("Geoapify routing is not configured.");

    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ results: [] }),
    }));

    await expect(
      getGeoapifyRouteEstimate(origin, destination, "car", "one-way", "test-key")
    ).rejects.toThrow("Geoapify did not return a usable route estimate.");
  });
});
