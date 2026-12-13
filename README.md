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

The API runs at `http://localhost:4000`, the web app at `http://localhost:5300`, and the interactive API docs at `http://localhost:4000/api/docs`.

The seed creates an admin account and sample upcoming events. Local defaults are `admin@gather.local` / `ChangeMe2026!`; change `ADMIN_EMAIL` and `ADMIN_PASSWORD` before seeding any shared environment. A user's role is never accepted from public registration.

## Tests

Start the Compose services with `npm run db:up`, create `backend/.env.test` from its example, then run:

```powershell
npm test
npm run test:coverage
```

The test script pushes the Prisma schema to the isolated database on port 6002 and runs Jest/Supertest against PostgreSQL. The suite covers authentication, authorization, event search and CRUD, booking validation, cancellation, seat restoration, and concurrent attempts to book the final seats. A successful result should report the complete suite passing; coverage thresholds are enforced in Jest configuration.

## API overview

| Method | Route | Access |
| --- | --- | --- |
| POST | `/api/auth/register` | Public |
| POST | `/api/auth/login` | Public |
| GET | `/api/events` | Authenticated |
| GET | `/api/events/search` | Authenticated |
| POST | `/api/events` | Admin |
| PUT / DELETE | `/api/events/:id` | Admin |
| GET | `/api/events/:id/cancellation-summary` | Admin |
| POST | `/api/events/:id/book` | Authenticated |
| POST | `/api/events/:id/add-seats` | Admin |
| GET | `/api/bookings/me` | Authenticated |
| POST | `/api/bookings/:id/cancel` | Authenticated owner |

All errors use `{ "success": false, "error": { "code", "message", "details?" } }`. Booking uses an atomic conditional seat decrement inside a database transaction, so simultaneous requests cannot sell more tickets than the event has. Total prices are saved as database decimals when the booking is created.

Deleting an event cancels its confirmed bookings and preserves booking history. The admin cancellation summary reports the amount to refund, but refunds must be issued outside Gather because the app has no payment processor.

## Architecture

The API follows `routes -> controllers -> services -> repositories -> Prisma/PostgreSQL`. Controllers parse requests and format responses; services enforce domain rules and transaction boundaries; repositories isolate Prisma queries. `backend/src/app.ts` builds the Express app independently from `backend/src/server.ts` so the test suite can exercise the API directly.

## Screenshots

Final application captures are stored in `screenshots/`:

![Gather desktop - dark mode](screenshots/desktop-dark.png)

![Gather mobile - dark mode](screenshots/mobile-dark.png)

The UI is responsive and can be viewed at `http://localhost:5300` after the local setup above.

See [TEST_REPORT.md](TEST_REPORT.md) for the backend build and integration-test results.

## My AI Usage

I used GitHub Copilot, running MAI Code 2 Flash, as an AI pair-programming tool throughout the assessment. I used it to plan and implement the layered Express API, React interface, Prisma model, integration tests, dark mode, setup documentation, and test report. I also used it to diagnose build failures, database locks, test-database setup, and UI/CSS issues.

AI substantially reduced time spent on repetitive scaffolding, test setup, documentation, and codebase exploration. It was most useful as a second implementation pass: I used the generated code as a starting point, then reviewed behavior, edited it to fit the repository, and verified changes with TypeScript builds and the PostgreSQL Jest/Supertest suite. AI did not replace testing or manual review. Complex decisions, especially atomic ticket reservations, authorization boundaries, and destructive event cancellation behavior, required explicit verification against the requirements and database state.

The main improvement from using AI is faster iteration. The main risk is accepting plausible code without checking runtime behavior or repository conventions, so I treated every generated change as untrusted until it passed a focused build or test.

## AI conversation history

The assessment requires complete, unedited AI conversation exports in `prompts/`. Export every session used and add the raw files there before submitting. `prompts/README.md` records that the export still needs to be added; it is not a substitute for the requested transcript.
