# Gather — Event Ticket Booking System

Gather is a full stack event discovery and ticket booking application built for the Incubyte assessment. It includes a React single page app, a layered Express and TypeScript API, and PostgreSQL persistence through Prisma. Users can browse and filter upcoming events, book tickets, and cancel eligible bookings. Admins can create, edit, and remove events and increase capacity.

## Technology

- React, TypeScript, Vite, and Tailwind CSS
- Node.js, Express, strict TypeScript, Zod, JWT, and bcryptjs
- PostgreSQL 16 and Prisma ORM
- Jest and Supertest integration tests
- Docker Compose with separate development and test databases

## Run locally

Requirements: Node.js 20+, npm, and Docker Desktop with the Linux container engine enabled.

```powershell
npm install
Copy-Item backend/.env.example backend/.env
Copy-Item backend/.env.test.example backend/.env.test
npm run db:up
npm run db:push -w backend
npm run seed
npm run dev
```

The API runs at `http://localhost:4000`, the web app at `http://localhost:5173`, and the interactive API docs at `http://localhost:4000/api/docs`.

The seed creates an admin account and sample upcoming events. Local defaults are `admin@gather.local` / `ChangeMe2026!`; change `ADMIN_EMAIL` and `ADMIN_PASSWORD` before seeding any shared environment. A user's role is never accepted from public registration.

## Tests

Start the Compose services with `npm run db:up`, create `backend/.env.test` from its example, then run:

```powershell
npm test
npm run test:coverage
```

The test script pushes the Prisma schema to the isolated database on port 5433 and runs Jest/Supertest against PostgreSQL. The suite covers authentication, authorization, event search and CRUD, booking validation, cancellation, seat restoration, and concurrent attempts to book the final seats. A successful result should report the complete suite passing; coverage thresholds are enforced in Jest configuration.

## API overview

| Method | Route | Access |
| --- | --- | --- |
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/events` | Authenticated |
| GET | `/api/events/search` | Authenticated |
| POST | `/api/events` | Admin |
| PUT / DELETE | `/api/events/:id` | Admin |
| POST | `/api/events/:id/book` | Authenticated |
| POST | `/api/events/:id/add-seats` | Admin |
| GET | `/api/bookings/me` | Authenticated |
| POST | `/api/bookings/:id/cancel` | Authenticated owner |

All errors use `{ "success": false, "error": { "code", "message", "details?" } }`. Booking uses an atomic conditional seat decrement inside a database transaction, so simultaneous requests cannot sell more tickets than the event has. Total prices are saved as database decimals when the booking is created.

## Architecture

The API follows `routes -> controllers -> services -> repositories -> Prisma/PostgreSQL`. Controllers parse requests and format responses; services enforce domain rules and transaction boundaries; repositories isolate Prisma queries. `backend/src/app.ts` builds the Express app independently from `backend/src/server.ts` so the test suite can exercise the API directly.

## Screenshots

Screenshots of the running desktop and mobile application should be saved in `screenshots/` before submission. The UI is responsive and can be viewed at `http://localhost:5173` after the local setup above.

See [TEST_REPORT.md](TEST_REPORT.md) for the backend build and integration-test results.

## My AI Usage

I used OpenAI Codex as an AI pair-programming tool to translate the assessment into an implementation plan, scaffold the API and React app, draft the Prisma model and service layers, create integration test cases, and refine the interface and setup documentation. I reviewed and adjusted the generated code while implementing the requirements, especially the database transaction behavior and access-control rules.

AI assistance sped up routine setup and helped keep the API, UI, and tests aligned. It also made verification more important: generated code can look complete while still depending on a running database, so the test suite and manual review are part of the work. Personalize this reflection to match your own interview discussion.

## AI conversation history

The assessment requires complete, unedited AI conversation exports in `prompts/`. Export every session used and add the raw files there before submitting. `prompts/README.md` records that the export still needs to be added; it is not a substitute for the requested transcript.
