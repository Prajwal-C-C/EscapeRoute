import { prisma } from "@/lib/prisma";

export async function deleteTripForUser(userId: string, tripId: string): Promise<boolean> {
  return prisma.$transaction(async (transaction) => {
    const trip = await transaction.trips.findFirst({
      where: { id: tripId, user_id: userId },
      select: { id: true },
    });

    if (!trip) return false;

    const itineraries = await transaction.itineraries.findMany({
      where: { trip_id: tripId },
      select: { id: true },
    });
    const itineraryIds = itineraries.map(({ id }) => id);

    if (itineraryIds.length > 0) {
      const days = await transaction.itinerary_days.findMany({
        where: { itinerary_id: { in: itineraryIds } },
        select: { id: true },
      });
      const dayIds = days.map(({ id }) => id);

      if (dayIds.length > 0) {
        const stops = await transaction.day_stops.findMany({
          where: { itinerary_day_id: { in: dayIds } },
          select: { id: true },
        });
        const stopIds = stops.map(({ id }) => id);

        if (stopIds.length > 0) {
          await transaction.route_segments.deleteMany({
            where: {
              OR: [{ from_stop: { in: stopIds } }, { to_stop: { in: stopIds } }],
            },
          });
        }

        await transaction.day_stops.deleteMany({
          where: { itinerary_day_id: { in: dayIds } },
        });
      }

      await transaction.itinerary_days.deleteMany({
        where: { itinerary_id: { in: itineraryIds } },
      });
      await transaction.itineraries.deleteMany({ where: { trip_id: tripId } });
    }

    await transaction.ai_recommendations.deleteMany({ where: { trip_id: tripId } });
    const deletion = await transaction.trips.deleteMany({
      where: { id: tripId, user_id: userId },
    });

    return deletion.count === 1;
  });
}
