import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/auth";
import { prisma } from "@/lib/prisma";
import { deleteTripForUser } from "@/features/trips/server/delete-trip";
import {
  TripUpdateValidationError,
  updateTripForUser,
} from "@/features/trips/server/update-trip";

// ==========================================
// GET: Fetch a single trip securely
// ==========================================
export async function GET(
  request: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;

    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const resolvedParams = await context.params;
    const tripId = resolvedParams.tripId;

    // Use findFirst because we are querying by multiple fields safely
    const trip = await prisma.trips.findFirst({
      where: {
        id: tripId,
        user_id: userId, // Ownership security check
      },
      include: { ai_recommendations: { where: { recommendation_type: 'itinerary' }, orderBy: { created_at: 'desc' } } },
    });

    if (!trip) {
      return NextResponse.json({ error: "Trip not found or unauthorized" }, { status: 404 });
    }

    return NextResponse.json(trip);
  } catch (error) {
    console.error("❌ Error fetching specific trip:", error);
    return NextResponse.json({ error: "Failed to fetch trip details" }, { status: 500 });
  }
}

// ==========================================
// DELETE: Delete a single trip securely
// ==========================================
export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;

    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { tripId } = await context.params;
    const deleted = await deleteTripForUser(userId, tripId);
    if (!deleted) {
      return NextResponse.json({ error: "Trip not found or unauthorized" }, { status: 404 });
    }

    return NextResponse.json(
      { success: true, message: "Trip deleted successfully" }, 
      { status: 200 }
    );
  } catch (error) {
    console.error("❌ Error deleting trip:", error);
    return NextResponse.json({ error: "Failed to delete trip" }, { status: 500 });
  }
}

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Trip details must be valid JSON." }, { status: 400 });
    }

    const { tripId } = await context.params;
    const trip = await updateTripForUser(userId, tripId, body);
    if (!trip) {
      return NextResponse.json({ error: "Trip not found or unauthorized" }, { status: 404 });
    }
    return NextResponse.json({ success: true, trip });
  } catch (error) {
    if (error instanceof TripUpdateValidationError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    console.error("❌ Error updating trip:", error);
    return NextResponse.json({ error: "Failed to update trip details" }, { status: 500 });
  }
}
