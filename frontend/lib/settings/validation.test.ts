import { describe, expect, it } from "vitest";
import { parseSettingsUpdate } from "./validation";

describe("parseSettingsUpdate", () => {
  it("trims and validates profile names", () => {
    expect(parseSettingsUpdate({ name: "  Alex Traveler " })).toEqual({
      ok: true,
      value: { name: "Alex Traveler" },
    });
    expect(parseSettingsUpdate({ name: "   " }).ok).toBe(false);
    expect(parseSettingsUpdate({ name: "a".repeat(256) }).ok).toBe(false);
  });

  it("accepts supported trip modes and rejects unsupported settings", () => {
    expect(parseSettingsUpdate({ defaultTravelMode: "bike" })).toEqual({
      ok: true,
      value: { defaultTravelMode: "bike" },
    });
    expect(parseSettingsUpdate({ defaultTravelMode: "plane" }).ok).toBe(false);
    expect(parseSettingsUpdate({ userId: "another-user", name: "Alex" }).ok).toBe(false);
    expect(parseSettingsUpdate(null).ok).toBe(false);
  });
});
