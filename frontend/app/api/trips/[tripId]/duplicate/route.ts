import { NextResponse } from "next/server";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/app/api/auth/[...nextauth]/auth";
import { duplicateTripForUser } from "@/features/trips/server/duplicate-trip";

export async function POST(
  _request: Request,
  context: { params: Promise<{ tripId: string }> }
) {
  try {
    const session = await getServerSession(authOptions);
    const userId = (session?.user as { id?: string } | undefined)?.id;
    if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const { tripId } = await context.params;
    const trip = await duplicateTripForUser(userId, tripId);
    if (!trip) {
      return NextResponse.json({ error: "Trip not found or unauthorized" }, { status: 404 });
    }
    return NextResponse.json({ success: true, trip }, { status: 201 });
  } catch (error) {
    console.error("❌ Error duplicating trip:", error);
    return NextResponse.json({ error: "Failed to duplicate trip" }, { status: 500 });
  }
}
