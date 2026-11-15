import { afterEach, describe, expect, it, vi } from "vitest";
import { geocodeGeoapifyPlace, searchGeoapifyPlaces } from "./geoapify";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Geoapify provider adapter", () => {
  it("maps autocomplete responses into shared location records", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [135.77, 35.01] },
              properties: {
                place_id: "place-1",
                formatted: "Kyoto, Japan",
                city: "Kyoto",
                country: "Japan",
              },
            },
          ],
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchGeoapifyPlaces("Kyoto", "test-key")).resolves.toEqual([
      {
        id: "place-1",
        name: "Kyoto, Japan",
        city: "Kyoto",
        state: "",
        country: "Japan",
        lat: 35.01,
        lng: 135.77,
      },
    ]);
    expect(fetchMock).toHaveBeenCalledOnce();
    expect(fetchMock.mock.calls[0][0]).toContain("text=Kyoto");
  });

  it("returns empty results for short searches without a provider request", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(searchGeoapifyPlaces("K", "test-key")).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns null coordinates if server geocoding fails", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network failure")));

    await expect(geocodeGeoapifyPlace("Kyoto", "test-key")).resolves.toEqual({
      lat: null,
      lng: null,
    });
  });
});
