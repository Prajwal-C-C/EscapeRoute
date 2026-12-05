export const DEFAULT_TRAVEL_MODES = ["car", "bike", "bus", "train"] as const;

export type DefaultTravelMode = (typeof DEFAULT_TRAVEL_MODES)[number];

export interface SettingsUpdate {
  name?: string;
  defaultTravelMode?: DefaultTravelMode;
}

export type SettingsUpdateResult =
  | { ok: true; value: SettingsUpdate }
  | { ok: false; error: string };

export function parseSettingsUpdate(value: unknown): SettingsUpdateResult {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return { ok: false, error: "Settings must be sent as an object." };
  }

  const body = value as Record<string, unknown>;
  const keys = Object.keys(body);
  if (keys.length === 0 || keys.some((key) => key !== "name" && key !== "defaultTravelMode")) {
    return { ok: false, error: "Provide a valid profile name or default travel mode." };
  }

  const updates: SettingsUpdate = {};
  if ("name" in body) {
    if (typeof body.name !== "string") {
      return { ok: false, error: "Name must be text." };
    }
    const name = body.name.trim();
    if (!name || name.length > 255 || /[\u0000-\u001f\u007f]/.test(name)) {
      return { ok: false, error: "Name must be between 1 and 255 characters." };
    }
    updates.name = name;
  }

  if ("defaultTravelMode" in body) {
    if (
      typeof body.defaultTravelMode !== "string" ||
      !DEFAULT_TRAVEL_MODES.includes(body.defaultTravelMode as DefaultTravelMode)
    ) {
      return { ok: false, error: "Choose a supported default travel mode." };
    }
    updates.defaultTravelMode = body.defaultTravelMode as DefaultTravelMode;
  }

  return { ok: true, value: updates };
}
