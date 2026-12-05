# API

All endpoints are served by the Next.js App Router from `frontend/app/api/`.
Unless indicated otherwise, JSON request bodies use `Content-Type:
application/json`. Authenticated routes require a valid NextAuth session.
Protected trip reads and writes are scoped to the signed-in user's ID.

## Authentication

| Method and path | Authentication | Request / result |
|---|---|---|
| `/api/auth/[...nextauth]` | NextAuth | NextAuth v4 sign-in, callback, session, and sign-out actions. Supports credentials and Google OAuth. |
| `POST /api/auth/register` | Public | `{ "name", "username", "email", "password" }`. Creates a credentials account; returns 201, 400 for invalid input, 409 for a duplicate account, or 503 if PostgreSQL is unavailable. |
| `POST /api/auth/password-reset/request` | Public, rate-limited | `{ "username", "email" }`. Returns a challenge ID only after Resend accepts the OTP email. |
| `POST /api/auth/password-reset/verify` | Public, challenge-bound | `{ "challengeId", "otp" }`. Returns a short-lived reset token on successful verification. |
| `POST /api/auth/password-reset/resend` | Public, challenge-bound | `{ "challengeId" }`. Applies cooldown and resend limits. |
| `POST /api/auth/password-reset/complete` | Public, challenge-bound | `{ "challengeId", "resetToken", "password", "confirmPassword" }`. Consumes the verified token and updates the password. |

Reset endpoints return validation, expiry, attempt-limit, rate-limit, and email
delivery failures as non-success HTTP responses. Never log or expose the OTP or
reset token.

## Trips

| Method and path | Authentication | Request / result |
|---|---|---|
| `GET /api/trips` | Required | Returns the signed-in user's trips. |
| `POST /api/trips` | Required | Creates a trip and generated itinerary. Accepts optional `destination_name`, `origin_name`, `trip_type`, `start_date`, `end_date`, `trip_days`, `travel_mode`, `interests`, `destination_lat`, `destination_lng`, `origin_lat`, and `origin_lng`. Returns `{ "success": true, "trip": ... }` with 201. Invalid JSON/details return 400; generation failures return an error response. |
| `GET /api/trips/[tripId]` | Required | Returns one trip and its itinerary recommendations only when owned by the session user; otherwise 404. |
| `DELETE /api/trips/[tripId]` | Required | Atomically deletes the owned trip and dependent itinerary records. Returns `{ "success": true, "message": "Trip deleted successfully" }`; non-owned/missing trips return 404. |

Trip text/date/coordinate values are validated in the trip feature service.
Dates must parse, the end date cannot precede the start date, and coordinates
must be in latitude/longitude ranges. Duration is bounded to 1–30 days before
generation.

## Dashboard and search history

| Method and path | Authentication | Request / result |
|---|---|---|
| `GET /api/dashboard/stats` | Required | Returns `totalTrips`, `countriesVisited`, `totalDays`, and `totalAttractions` for the current user. |
| `GET /api/search-history` | Required | Returns up to 10 recent searches for the current user. |
| `POST /api/search-history` | Required | `{ "query": "..." }`; adds or refreshes a recent search and keeps the latest 10. |
| `DELETE /api/search-history` | Required | Clears the current user's search history. |

## External provider calls

There is no public Groq test endpoint. Trip generation calls Groq from the
authenticated `POST /api/trips` flow. The browser uses Geoapify autocomplete;
server-side trip creation may use Geoapify geocoding. Resend is used only by
the password-reset flow. Provider credentials are server configuration and
must not be returned by API responses.

There are currently no standalone `/api/places`, `/api/maps`, or
`/api/itineraries` endpoints.
