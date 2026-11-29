import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { getItineraryErrorMessage, getItineraryErrorStatus } from '@/features/itinerary/server/generation';
import { getDatabaseFailure } from '@/lib/database-errors';
import { prisma } from '@/lib/prisma';
import {
  buildTripLibraryQuery,
  type TripLibraryCategory,
  type TripLibrarySort,
  type TripLibraryTravelMode,
  type TripLibraryTripType,
} from '@/features/trips/server/trip-library';
import {
  createTripWithItinerary,
  EmptyItineraryError,
  TripRequestValidationError,
} from '@/features/trips/server/create-trip';

export const dynamic = 'force-dynamic';

// ==========================================
// GET: Fetch ONLY the logged-in user's trips
// ==========================================
export async function GET(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const searchParams = request.nextUrl.searchParams;
    if (searchParams.has('limit') || searchParams.has('page')) {
      const readPositiveInteger = (key: string, fallback: number, maximum: number) => {
        const raw = searchParams.get(key);
        if (raw === null) return fallback;
        const parsed = Number(raw);
        return Number.isSafeInteger(parsed) && parsed > 0 && parsed <= maximum
          ? parsed
          : null;
      };
      const page = readPositiveInteger('page', 1, 10000);
      const limit = readPositiveInteger('limit', 12, 50);
      if (page === null || limit === null) {
        return NextResponse.json({ error: "Page and limit must be positive integers within the supported range." }, { status: 400 });
      }

      const category = searchParams.get('category') || 'all';
      const sort = searchParams.get('sort') || 'newest';
      const travelMode = searchParams.get('travelMode') || undefined;
      const tripType = searchParams.get('tripType') || undefined;
      const search = searchParams.get('search')?.trim() || undefined;
      const dateFrom = searchParams.get('dateFrom') || undefined;
      const dateTo = searchParams.get('dateTo') || undefined;
      const today = searchParams.get('today') || new Date().toISOString().slice(0, 10);
      const isCategory = (value: string): value is TripLibraryCategory =>
        value === 'all' || value === 'upcoming' || value === 'in-progress' || value === 'completed';
      const isSort = (value: string): value is TripLibrarySort =>
        value === 'newest' || value === 'oldest' || value === 'upcoming';
      const isTravelMode = (value: string): value is TripLibraryTravelMode =>
        value === 'car' || value === 'bike' || value === 'bus' || value === 'train';
      const isTripType = (value: string): value is TripLibraryTripType =>
        value === 'one-way' || value === 'round-trip';
      const validatedTravelMode = travelMode === undefined
        ? undefined
        : isTravelMode(travelMode) ? travelMode : null;
      const validatedTripType = tripType === undefined
        ? undefined
        : isTripType(tripType) ? tripType : null;
      const isCalendarDate = (value: string) => {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
        const parsed = new Date(`${value}T00:00:00.000Z`);
        return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
      };

      if (!isCategory(category)) {
        return NextResponse.json({ error: "One or more trip filters are invalid." }, { status: 400 });
      }
      if (!isSort(sort)) {
        return NextResponse.json({ error: "One or more trip filters are invalid." }, { status: 400 });
      }
      if (validatedTravelMode === null) {
        return NextResponse.json({ error: "One or more trip filters are invalid." }, { status: 400 });
      }
      if (validatedTripType === null) {
        return NextResponse.json({ error: "One or more trip filters are invalid." }, { status: 400 });
      }
      if (
        (search && search.length > 120) ||
        !isCalendarDate(today) ||
        (dateFrom && !isCalendarDate(dateFrom)) ||
        (dateTo && !isCalendarDate(dateTo)) ||
        (dateFrom && dateTo && dateTo < dateFrom)
      ) {
        return NextResponse.json({ error: "One or more trip filters are invalid." }, { status: 400 });
      }

      const { where, orderBy } = buildTripLibraryQuery(
        userId,
        {
          category,
          search,
          travelMode: validatedTravelMode,
          tripType: validatedTripType,
          dateFrom,
          dateTo,
          sort,
        },
        today
      );
      const trips = await prisma.trips.findMany({
        where,
        orderBy,
        skip: (page - 1) * limit,
        take: limit + 1,
      });

      return NextResponse.json({
        trips: trips.slice(0, limit),
        page,
        hasMore: trips.length > limit,
      });
    }

    const userTrips = await prisma.trips.findMany({
      where: { user_id: userId }, // Filter securely by user_id
      orderBy: { created_at: 'desc' }
    });
    
    return NextResponse.json(userTrips);
  } catch (error) {
    console.error("❌ GET Database error:", error);
    const failure = getDatabaseFailure(error, "Failed to fetch trips");
    return NextResponse.json({ error: failure.message }, { status: failure.status });
  }
}

// ==========================================
// POST: Save a new trip attached to the user
// ==========================================
export async function POST(request: NextRequest) {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Trip details must be valid JSON." }, { status: 400 });
    }
    const newTrip = await createTripWithItinerary(userId, body);
    return NextResponse.json({ success: true, trip: newTrip }, { status: 201 });
  } catch (error) {
    if (error instanceof TripRequestValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof EmptyItineraryError) {
      return NextResponse.json({ error: error.message }, { status: 502 });
    }
    console.error("❌ POST Database error:", error);
    const failure = getDatabaseFailure(error, getItineraryErrorMessage(error));
    const status = failure.status === 503 ? 503 : getItineraryErrorStatus(error);
    return NextResponse.json({ error: failure.message }, { status });
  }
}
