import { NextRequest, NextResponse } from 'next/server';
import { getServerSession } from 'next-auth/next';
import { authOptions } from '@/app/api/auth/[...nextauth]/auth';
import { getItineraryErrorMessage, getItineraryErrorStatus } from '@/features/itinerary/server/generation';
import { getDatabaseFailure } from '@/lib/database-errors';
import { prisma } from '@/lib/prisma';
import {
  createTripWithItinerary,
  EmptyItineraryError,
  TripRequestValidationError,
} from '@/features/trips/server/create-trip';

export const dynamic = 'force-dynamic';

// ==========================================
// GET: Fetch ONLY the logged-in user's trips
// ==========================================
export async function GET() {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;

    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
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
