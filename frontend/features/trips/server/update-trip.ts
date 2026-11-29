import { prisma } from "@/lib/prisma";

interface TripUpdateInput {
  destination_name: string;
  origin_name: string | null;
  start_date: string | null;
  end_date: string | null;
  trip_days: number;
  travel_mode: string;
  trip_type: "one-way" | "round-trip";
}

export class TripUpdateValidationError extends Error {}

function readDate(value: unknown, field: string): string | null {
  if (value === null || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw new TripUpdateValidationError(`${field} must be a valid calendar date.`);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw new TripUpdateValidationError(`${field} must be a valid calendar date.`);
  }
  return value;
}

export function validateTripUpdateInput(value: unknown): TripUpdateInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TripUpdateValidationError("Trip updates must be sent as an object.");
  }

  const body = value as Record<string, unknown>;
  if (
    typeof body.destination_name !== "string" ||
    !body.destination_name.trim() ||
    body.destination_name.trim().length > 255
  ) {
    throw new TripUpdateValidationError("Enter a destination of at most 255 characters.");
  }
  if (
    body.origin_name !== null &&
    body.origin_name !== undefined &&
    (typeof body.origin_name !== "string" || body.origin_name.trim().length > 255)
  ) {
    throw new TripUpdateValidationError("Origin must be text of at most 255 characters.");
  }
  const startDate = readDate(body.start_date, "Start date");
  const endDate = readDate(body.end_date, "End date");
  if (startDate && endDate && endDate < startDate) {
    throw new TripUpdateValidationError("End date cannot be before start date.");
  }
  if (!Number.isInteger(body.trip_days) || Number(body.trip_days) < 1) {
    throw new TripUpdateValidationError("Trip duration must be at least one day.");
  }
  if (
    body.travel_mode !== "car" &&
    body.travel_mode !== "bike" &&
    body.travel_mode !== "bus" &&
    body.travel_mode !== "train" &&
    body.travel_mode !== "flight" &&
    body.travel_mode !== "cycle"
  ) {
    throw new TripUpdateValidationError("Choose a supported transportation mode.");
  }
  if (body.trip_type !== "one-way" && body.trip_type !== "round-trip") {
    throw new TripUpdateValidationError("Choose One Way or Round Trip.");
  }

  return {
    destination_name: body.destination_name.trim(),
    origin_name: typeof body.origin_name === "string" && body.origin_name.trim()
      ? body.origin_name.trim()
      : null,
    start_date: startDate,
    end_date: endDate,
    trip_days: Number(body.trip_days),
    travel_mode: body.travel_mode,
    trip_type: body.trip_type,
  };
}

export async function updateTripForUser(
  userId: string,
  tripId: string,
  value: unknown
) {
  const input = validateTripUpdateInput(value);

  return prisma.$transaction(async (transaction) => {
    const existing = await transaction.trips.findFirst({
      where: { id: tripId, user_id: userId },
      select: {
        id: true,
        destination_name: true,
        origin_name: true,
      },
    });
    if (!existing) return null;

    const destinationChanged = existing.destination_name !== input.destination_name;
    const originChanged = existing.origin_name !== input.origin_name;
    const updated = await transaction.trips.updateMany({
      where: { id: existing.id, user_id: userId },
      data: {
        destination_name: input.destination_name,
        origin_name: input.origin_name,
        start_date: input.start_date ? new Date(input.start_date) : null,
        end_date: input.end_date ? new Date(input.end_date) : null,
        trip_days: input.trip_days,
        travel_mode: input.travel_mode,
        trip_type: input.trip_type,
        ...(destinationChanged ? { destination_lat: null, destination_lng: null } : {}),
        ...(originChanged ? { origin_lat: null, origin_lng: null } : {}),
      },
    });
    if (updated.count !== 1) return null;
    return transaction.trips.findFirst({
      where: { id: existing.id, user_id: userId },
    });
  });
}
