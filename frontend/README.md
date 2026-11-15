# EscapeRoute frontend

The EscapeRoute frontend is a Next.js App Router application that provides
authentication, trip planning, dashboards, maps, discovery, and itinerary
views. It uses NextAuth.js v4, Prisma 7 with the PostgreSQL adapter, and
TypeScript.

## Requirements

- Node.js LTS and npm
- PostgreSQL/Neon database configured through `DATABASE_URL`
- `NEXTAUTH_SECRET` and `NEXTAUTH_URL`
- Optional integrations: Google OAuth, Groq itinerary generation, Geoapify
  place search/geocoding, and Resend password-reset email

Copy your local settings into `frontend/.env.local`; never commit environment
files or print secret values. Variable names currently used by the app include
`DATABASE_URL`, `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `GROQ_API_KEY`, `GROQ_MODEL`, `GEOAPIFY_API_KEY`,
`NEXT_PUBLIC_GEOAPIFY_API_KEY`, `RESEND_API_KEY`, and `EMAIL_FROM`.

## Development

```powershell
npm install
npx prisma generate
npx prisma migrate deploy
npm run dev
```

`npm run dev` starts the app at `http://localhost:3001`.

## Validation

```powershell
npm test
npm run lint
npx tsc --noEmit
npx prisma validate
npx prisma generate
npm run build
```

Vitest is used for the existing unit and API-handler tests.

## Password reset email

Password reset codes are sent through the Resend API. Configure these
server-only settings in `.env.local` and in the deployment environment:

```env
RESEND_API_KEY=re_...
EMAIL_FROM="EscapeRoute <no-reply@your-verified-domain.com>"
```

Create a Resend API key at [resend.com/api-keys](https://resend.com/api-keys).
Add and verify a sender domain at
[resend.com/domains](https://resend.com/domains), then publish the DNS records
Resend provides. `EMAIL_FROM` must use a verified sender (or an address Resend
allows for testing). Restart the server after changing environment settings.
Do not use a `NEXT_PUBLIC_` prefix for either variable.

Apply the reset tables using `npx prisma migrate deploy` from this directory
before enabling the reset flow.

## Production deployment

Deploy using a Next.js-compatible host. Set environment variables in the host's
secret configuration, configure OAuth callback URLs and verified email sender
domains, and apply Prisma migrations before serving traffic. Build with
`npm run build` and start with `npm run start`.
