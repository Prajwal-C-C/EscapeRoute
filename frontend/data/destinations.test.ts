import { describe, expect, it } from "vitest";
import {
  destinations,
  getDestinationBySlug,
  getDestinationsByCategory,
} from "./destinations";
import { DESTINATION_CATEGORIES } from "@/types/destination";

describe("destination catalog", () => {
  it("includes the requested destinations and all eight discovery categories", () => {
    expect(DESTINATION_CATEGORIES).toHaveLength(8);
    expect(destinations.map(({ slug }) => slug)).toEqual(
      expect.arrayContaining([
        "coorg",
        "chikmagalur",
        "gokarna",
        "hampi",
        "goa",
        "munnar",
        "ooty",
        "manali",
        "dandeli",
        "jog-falls",
        "mysuru",
        "varanasi",
        "jaipur",
        "rishikesh",
        "bandipur",
      ]),
    );
    expect(destinations.every((destination) => destination.gallery.length > 0)).toBe(true);
  });

  it("filters destinations by category and returns all destinations when unfiltered", () => {
    const beaches = getDestinationsByCategory("Beaches");
    expect(beaches.length).toBeGreaterThan(0);
    expect(beaches.every((destination) => destination.categories.includes("Beaches"))).toBe(true);
    expect(getDestinationsByCategory(null)).toHaveLength(destinations.length);
  });

  it("finds details by slug and returns undefined for unknown slugs", () => {
    expect(getDestinationBySlug("coorg")?.name).toBe("Coorg");
    expect(getDestinationBySlug("not-a-place")).toBeUndefined();
  });
});
