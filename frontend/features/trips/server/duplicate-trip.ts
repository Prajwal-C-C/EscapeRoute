import { prisma } from "@/lib/prisma";

export async function duplicateTripForUser(userId: string, tripId: string) {
  return prisma.$transaction(async (transaction) => {
    const source = await transaction.trips.findFirst({
      where: { id: tripId, user_id: userId },
      include: {
        ai_recommendations: {
          orderBy: { created_at: "desc" },
        },
      },
    });
    if (!source) return null;

    return transaction.trips.create({
      data: {
        user_id: userId,
        destination_name: source.destination_name,
        destination_lat: source.destination_lat,
        destination_lng: source.destination_lng,
        origin_name: source.origin_name,
        origin_lat: source.origin_lat,
        origin_lng: source.origin_lng,
        start_date: source.start_date,
        end_date: source.end_date,
        trip_days: source.trip_days,
        max_distance_per_day: source.max_distance_per_day,
        travel_mode: source.travel_mode,
        trip_type: source.trip_type,
        interests: [...source.interests],
        status: "draft",
        ai_recommendations: {
          create: source.ai_recommendations.map(({ recommendation_type, content }) => ({
            recommendation_type,
            content: content ?? undefined,
          })),
        },
      },
    });
  });
}
