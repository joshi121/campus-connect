# CampusConnect MVP

A first functional PERN implementation for a college-fest discovery and sponsorship platform.

## Stack
- React + Vite frontend
- Node.js + Express API
- PostgreSQL + Prisma ORM
- Cookie-based JWT sessions, bcrypt password hashing
- Cloudinary-ready image URL fields (upload integration is not wired yet)

## Roles and MVP scope
- **Attendee:** sign up, log in, browse published fests, follow a fest.
- **Organizer:** MNIT Jaipur `@mnit.ac.in` email signup, create draft fests, add events, publish/unpublish fests, review and accept/reject sponsor requests.
- **Sponsor:** create a company profile during signup, browse published fests, send one connection request per fest, see request status.
- No payment processing, ticket sales, chat, email verification, password reset, or admin moderation in this first build.

## Prerequisites
- Node.js 20+
- PostgreSQL database (Neon is one option)

## Run locally

### 1. Database and API
```bash
cd server
cp .env.example .env
# Set DATABASE_URL and a long random JWT_SECRET in .env
npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```
The API runs at `http://localhost:4000`. Health check: `http://localhost:4000/api/health`.

### 2. Frontend
In a second terminal:
```bash
cd client
cp .env.example .env
npm install
npm run dev
```
Open `http://localhost:5173`.

## Environment variables
Server `.env`:
- `DATABASE_URL`: PostgreSQL connection string. For hosted Postgres, use the provider's pooled/runtime connection URL as appropriate; use its direct URL for Prisma migrations if the provider requires separate URLs.
- `JWT_SECRET`: random secret, at least 32 random characters recommended.
- `CLIENT_URL`: frontend origin; comma-separated origins are accepted by the current CORS configuration.
- `PORT`: optional, defaults to 4000.
- `NODE_ENV`: set to `production` in production.

Client `.env`:
- `VITE_API_URL`: API base URL, e.g. `https://your-api.example.com/api`.

## Deployment outline
1. Create a PostgreSQL database and copy its connection string.
2. Deploy `server` as a Node web service. Set the server environment variables. Build command: `npm install && npx prisma generate`; start command: `npx prisma migrate deploy && npm start` (after committing a migration generated locally).
3. Deploy `client` as a static site. Build command: `npm install && npm run build`; output directory: `dist`. Set `VITE_API_URL` to the deployed API URL plus `/api`.
4. Set `CLIENT_URL` to the exact deployed frontend origin. Use HTTPS in production so the session cookie is secure.

## Important production work still required
This is a starter MVP codebase, not yet a verified production deployment. Before inviting real users:
- Add email verification and password reset.
- Add rate limiting, stronger request validation, CSRF protection appropriate to the cookie/session design, and audit logging.
- Add organizer approval/admin controls and a real college-domain allowlist policy.
- Add file upload integration (Cloudinary signed uploads) rather than accepting arbitrary poster URLs.
- Add profile edit screens and richer profile validation.
- Add attendee followed-fest management and announcements UI.
- Add automated tests, accessibility review, error monitoring, database backups, and load testing.
- Review privacy policy, terms, retention, and Indian data-protection obligations before public launch.

## Current limitations
- Organizer signup checks the `@mnit.ac.in` suffix only; it does not verify mailbox ownership.
- Fest poster and promo video are URL fields; the app does not upload files.
- Sponsorship connection requests are free and have no payment or chat.
- There is no admin console in this MVP.
