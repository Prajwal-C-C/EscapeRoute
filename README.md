# EscapeRoute

EscapeRoute is an AI-powered travel planner for creating trips and generating
day-by-day itineraries. It supports credential and Google sign-in, saved trips,
dashboard statistics, destination autocomplete, discovery pages, and OTP-based
password reset by email.

## Technology

Next.js App Router, React, TypeScript, Tailwind CSS, NextAuth.js v4, Prisma 7,
PostgreSQL with `@prisma/adapter-pg`, Groq, Geoapify, Resend, and Vitest.

## Quick start

1. Install Node.js LTS and npm.
2. Configure local environment variables as described in
   [docs/SETUP.md](./docs/SETUP.md).
3. From `frontend`, install dependencies, validate/generate Prisma, apply
   migrations, and start the app:

   ```powershell
   npm install
   npx prisma validate
   npx prisma generate
   npx prisma migrate deploy
   npm run dev
   ```

4. Run tests and checks with `npm test`, `npm run lint`, `npx tsc --noEmit`,
   and `npm run build`.

Never commit environment files or expose server secrets through `NEXT_PUBLIC_`
variables.

## Project documentation

- [Setup and deployment](./docs/SETUP.md)
- [Architecture and folder structure](./docs/ARCHITECTURE.md)
- [Database schema and relationships](./docs/DATABASE.md)
- [API endpoints and request formats](./docs/API.md)
