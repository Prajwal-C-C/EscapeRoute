import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateItinerary } from "@/features/itinerary/server/generation";
import { geocodeGeoapifyPlace } from "@/features/maps/providers/geoapify";

interface TripCreationInput {
  destination_name?: string;
  origin_name?: string;
  trip_type?: string;
  start_date?: string;
  end_date?: string;
  trip_days?: number;
  travel_mode?: string;
  interests: string[];
  destination_lat?: number;
  destination_lng?: number;
  origin_lat?: number;
  origin_lng?: number;
}

export class TripRequestValidationError extends Error {}

export class EmptyItineraryError extends Error {
  constructor() {
    super("The itinerary service returned an empty response. Please try again.");
  }
}

export function validateTripCreationInput(value: unknown): TripCreationInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new TripRequestValidationError("Trip details must be sent as an object.");
  }

  const body = value as Record<string, unknown>;
  const readOptionalText = (key: string, maximumLength: number): string | undefined => {
    const item = body[key];
    if (item === undefined || item === null || item === "") return undefined;
    if (typeof item !== "string" || item.trim().length > maximumLength) {
      throw new TripRequestValidationError(`${key} must be a text value of at most ${maximumLength} characters.`);
    }
    return item.trim();
  };
  const readCoordinate = (key: string): number | undefined => {
    const item = body[key];
    if (item === undefined || item === null || item === "") return undefined;
    if (typeof item !== "number" || !Number.isFinite(item)) {
      throw new TripRequestValidationError(`${key} must be a finite number.`);
    }
    if ((key.endsWith("_lat") && (item < -90 || item > 90)) || (key.endsWith("_lng") && (item < -180 || item > 180))) {
      throw new TripRequestValidationError(`${key} is outside the valid coordinate range.`);
    }
    return item;
  };

  const destinationName = readOptionalText("destination_name", 200);
  const originName = readOptionalText("origin_name", 200);
  const tripType = readOptionalText("trip_type", 30);
  const travelMode = readOptionalText("travel_mode", 30);
  const startDate = readOptionalText("start_date", 40);
  const endDate = readOptionalText("end_date", 40);
  const rawDuration = body.trip_days;
  if (
    rawDuration !== undefined &&
    rawDuration !== null &&
    !Number.isInteger(Number(rawDuration))
  ) {
    throw new TripRequestValidationError("trip_days must be a whole number.");
  }
  const tripDays = rawDuration === undefined || rawDuration === null
    ? undefined
    : Number(rawDuration);

  for (const [field, date] of [["start_date", startDate], ["end_date", endDate]] as const) {
    if (date && Number.isNaN(Date.parse(date))) {
      throw new TripRequestValidationError(`${field} must be a valid date.`);
    }
  }
  if (startDate && endDate && Date.parse(endDate) < Date.parse(startDate)) {
    throw new TripRequestValidationError("end_date must not be before start_date.");
  }

  const interests = body.interests === undefined || body.interests === null
    ? []
    : Array.isArray(body.interests)
      ? body.interests.filter((item): item is string => typeof item === "string").slice(0, 12)
      : (() => { throw new TripRequestValidationError("interests must be a list of text values."); })();

  return {
    destination_name: destinationName,
    origin_name: originName,
    trip_type: tripType,
    start_date: startDate,
    end_date: endDate,
    trip_days: tripDays,
    travel_mode: travelMode,
    interests,
    destination_lat: readCoordinate("destination_lat"),
    destination_lng: readCoordinate("destination_lng"),
    origin_lat: readCoordinate("origin_lat"),
    origin_lng: readCoordinate("origin_lng"),
  };
}

export function buildTripItineraryPrompt(input: TripCreationInput, duration: number): string {
  return [
    `Create a practical ${duration}-day travel itinerary for ${input.destination_name || "the selected destination"}.`,
    input.origin_name ? `Origin: ${input.origin_name}.` : "",
    `Trip type: ${input.trip_type || "one-way"}. Transport: ${input.travel_mode || "unspecified"}.`,
    `Dates: ${input.start_date || "not specified"} to ${input.end_date || "not specified"}.`,
    `Interests: ${input.interests.length ? input.interests.join(", ") : "general highlights, local food, and culture"}.`,
    `CRITICAL FORMATTING GUIDELINES:
- DO NOT use markdown tables or pipe columns.
- Make it less sentence-heavy: write short, punchy summary bullet points highlighting WHERE TO VISIT.
- Structure strictly day-by-day using headings: "### Day 1: [Short Theme/Title]", "### Day 2: [Short Theme/Title]", etc.
- Under each Day, provide:
  * **Places to Visit**: Comma-separated list of 3-5 key attractions or spots for the day.
  * **Morning**: 2-3 short bullet points (spot name + 1 short summary note, breakfast/coffee spot).
  * **Afternoon**: 2-3 short bullet points (spot name + 1 short summary note, lunch spot).
  * **Evening**: 2-3 short bullet points (sunset/stroll spot, dinner spot).
- Keep each bullet point brief (under 15 words) so it reads like an easy-to-scan summary of places to visit.
- Optionally include 2-3 practical tips at the end under "### Quick Travel Tips".`,
  ].filter(Boolean).join("\n");
}

export async function createTripWithItinerary(userId: string, value: unknown) {
  const input = validateTripCreationInput(value);
  let destinationCoordinates = {
    lat: input.destination_lat || null,
    lng: input.destination_lng || null,
  };
  if (!destinationCoordinates.lat && input.destination_name) {
    destinationCoordinates = await geocodeGeoapifyPlace(
      input.destination_name,
      process.env.GEOAPIFY_API_KEY || process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY
    );
  }
  let originCoordinates = {
    lat: input.origin_lat || null,
    lng: input.origin_lng || null,
  };
  if (!originCoordinates.lat && input.origin_name) {
    originCoordinates = await geocodeGeoapifyPlace(
      input.origin_name,
      process.env.GEOAPIFY_API_KEY || process.env.NEXT_PUBLIC_GEOAPIFY_API_KEY
    );
  }
  const duration = Number.isInteger(Number(input.trip_days))
    ? Math.min(Math.max(Number(input.trip_days), 1), 30)
    : 1;
  const generatedContent = await generateItinerary(buildTripItineraryPrompt(input, duration));

  if (!generatedContent?.trim()) throw new EmptyItineraryError();

  const tripData: Prisma.tripsUncheckedCreateInput = {
    user_id: userId,
    destination_name: input.destination_name || "Unknown Destination",
    trip_days: duration,
    travel_mode: input.travel_mode || null,
    interests: input.interests,
    status: "planned",
    trip_type: input.trip_type || null,
    origin_name: input.origin_name || null,
    destination_lat: input.destination_lat ?? destinationCoordinates.lat,
    destination_lng: input.destination_lng ?? destinationCoordinates.lng,
    origin_lat: input.origin_lat ?? originCoordinates.lat,
    origin_lng: input.origin_lng ?? originCoordinates.lng,
    start_date: input.start_date ? new Date(input.start_date) : null,
    end_date: input.end_date ? new Date(input.end_date) : null,
  };

  return prisma.trips.create({
    data: {
      ...tripData,
      ai_recommendations: {
        create: { recommendation_type: "itinerary", content: { text: generatedContent } },
      },
    },
  });
}
