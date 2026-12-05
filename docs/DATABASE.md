# Database

EscapeRoute uses PostgreSQL through Prisma 7 and `@prisma/adapter-pg`. The
Prisma schema is `frontend/prisma/schema.prisma`; datasource connection
configuration is supplied through `DATABASE_URL` in
`frontend/prisma.config.ts`. Application code imports the shared Prisma
singleton from `frontend/lib/prisma.ts`.

## Main entities

- `User` maps to the `users` table. It owns NextAuth `Account` and `Session`
  rows, trips, reviews, saved places, search history, preferences, and password
  reset OTPs.
- `trips` stores owner, destination/origin, dates, duration, transport, status,
  and interests.
- `ai_recommendations` stores generated itinerary content and can reference a
  trip.
- `itineraries` references a trip. It contains `itinerary_days`, which contain
  `day_stops`. Stops can reference places and are endpoints for
  `route_segments`.
- `places` stores destination/place metadata and relates to categories, images,
  restaurants, hotels, reviews, saved places, and day stops.
- `search_history` stores user-scoped recent searches.
- `PasswordResetOtp` stores only hashed OTP/reset-token material, expiry and
  attempt state; `PasswordResetRateLimit` stores hashed client rate-limit keys.
- `weather_cache` and `spatial_ref_sys` support the schema's weather and
  PostGIS-related data.

NextAuth also uses `VerificationToken`; password reset tables are mapped to
`password_reset_otps` and `password_reset_rate_limits`.

## Referential integrity and trip deletion

Most legacy trip and itinerary relations specify `onDelete: NoAction`, not
cascade. The trip DELETE handler therefore removes dependent data explicitly
inside one Prisma interactive transaction. The deletion sequence is route
segments, day stops, itinerary days, itineraries, AI recommendations, then the
owned trip. If any step fails, the transaction rolls back.

Some newer authentication relations use database cascades (for example
NextAuth `Account` and `Session` rows when a user is deleted); this is separate
from trip deletion.

## Migrations and commands

Committed migrations live in `frontend/prisma/migrations/`. Apply them to a
configured database from the `frontend` directory:

```powershell
npx prisma validate
npx prisma generate
npx prisma migrate deploy
```

Do not use production credentials for destructive test operations. A database
connection check requires a valid `DATABASE_URL` and network access to the
PostgreSQL server.
