# EscapeRoute architecture

EscapeRoute is a Next.js App Router application. Route handlers under
`frontend/app/api/` handle HTTP parsing, authentication, and response status;
feature modules contain domain logic where it is currently shared or
substantial. The application uses a shared Prisma client from
`frontend/lib/prisma.ts`.

## Current structure

```text
frontend/
├── app/                 # App Router pages, layouts, and API route handlers
│   └── api/
│       ├── auth/        # NextAuth, registration, and password reset
│       ├── dashboard/   # Dashboard statistics
│       ├── search-history/
│       └── trips/       # Trip collection and per-trip endpoints
├── components/          # Shared UI, auth, dashboard, landing, and layout
├── features/
│   ├── itinerary/server/ # Groq itinerary generation and error mapping
│   ├── maps/             # Location types and Geoapify provider adapter
│   └── trips/server/     # Trip creation/validation and transactional deletion
├── lib/                  # Prisma, auth, database errors, and provider clients
├── prisma/               # PostgreSQL schema and migrations
└── types/                # NextAuth type augmentation
```

App Router pages continue to own page-level UI, including places, discovery,
restaurants, maps, and trip screens. There are no separate places/maps API
routes or route-optimization service in the current implementation.

## Request and data flow

- Authentication uses NextAuth.js v4 with JWT sessions. Credentials use
  `bcryptjs`; Google OAuth requires configured Google credentials.
- Authenticated API handlers read the user ID from the NextAuth session and
  scope trip and dashboard data to that user.
- Trip creation validates the request in
  `frontend/features/trips/server/create-trip.ts`, optionally geocodes via the
  Geoapify adapter, calls Groq for an itinerary, then stores the trip and its
  recommendation with Prisma.
- Trip deletion delegates to
  `frontend/features/trips/server/delete-trip.ts`. Its interactive Prisma
  transaction checks ownership and removes dependent route segments, stops,
  itinerary days, itineraries, recommendations, and the trip as one unit.
- Geoapify is isolated in `frontend/features/maps/providers/geoapify.ts`.
  It currently supports autocomplete and geocoding; directions and route
  optimization are not implemented as separate provider modules.
- Password reset uses short-lived OTPs sent via Resend and hashed reset
  credentials stored in PostgreSQL.

## Conventions and boundaries

- Keep Next.js route files focused on HTTP/auth concerns and response formats.
- Put server-only business logic in the owning feature's `server/` directory.
- Keep external map integrations behind `features/maps` provider adapters.
- Import the singleton Prisma instance; do not instantiate Prisma in routes.
- Avoid creating empty feature/API folders. Extract code when a clear boundary
  or reuse exists, and preserve existing route paths during reorganizations.

## Testing

Vitest is used for unit tests and API-handler tests in the frontend tree.
Current tests cover registration/password-reset logic, map provider behavior,
trip creation, trip deletion, and trip API behavior. There is no configured
browser E2E or database-backed integration test suite.
