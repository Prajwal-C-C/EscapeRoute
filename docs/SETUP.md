# Local setup and deployment

## Requirements

- Node.js LTS and npm
- PostgreSQL (including a compatible hosted PostgreSQL service)
- Optional provider accounts for Google OAuth, Groq, Geoapify, and Resend

## Local development

1. Create a local environment file at `frontend/.env.local` (or use another
   Next.js-supported local env file) and configure:
   - `DATABASE_URL`
   - `NEXTAUTH_SECRET`
   - `NEXTAUTH_URL` (for local development, the app defaults to port 3001)
   - `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` for Google sign-in
   - `GROQ_API_KEY` for AI itinerary generation; `GROQ_MODEL` is optional
   - `NEXT_PUBLIC_GEOAPIFY_API_KEY` for browser autocomplete; server geocoding
     reads `GEOAPIFY_API_KEY` or that public-key fallback
   - `RESEND_API_KEY` and `EMAIL_FROM` for password reset

   Never commit environment files. Keep secrets server-side; the Geoapify
   variable prefixed with `NEXT_PUBLIC_` is intentionally exposed to browser
   code and must be treated as a public provider key.
2. Install dependencies and prepare the database:

   ```powershell
   cd frontend
   npm install
   npx prisma validate
   npx prisma generate
   npx prisma migrate deploy
   ```

3. Start the frontend:

   ```powershell
   npm run dev
   ```

   The configured development port is 3001.
4. Run checks:

   ```powershell
   npm test
   npm run lint
   npx tsc --noEmit
   npm run build
   ```

## Provider setup

- Configure Google OAuth redirect URLs for the deployed NextAuth callback
  (`/api/auth/callback/google`) and the local app URL.
- Add `GROQ_API_KEY` to enable itinerary generation. There is no test endpoint;
  test generation through an authenticated trip creation flow.
- Configure Geoapify for location autocomplete/geocoding.
- For password reset, configure Resend credentials and a sender address
  accepted by the Resend account. Apply Prisma migrations before enabling the
  flow.

## Deployment

Deploy the Next.js application from `frontend` on a Next.js-compatible host.
Configure production environment variables in the host's secret settings,
provision PostgreSQL, and apply committed schema migrations with
`npx prisma migrate deploy` before serving traffic. Then build and start using
the project's `npm run build` and `npm run start` scripts. Configure OAuth
callback URLs and required provider domains/permissions for the production
host.
