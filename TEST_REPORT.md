# Test Report

## Environment

- Windows
- Node.js 20+
- PostgreSQL 16 through Docker Compose
- Prisma 6.19.3
- Jest 30 and Supertest

## Verification

| Check | Result |
| --- | --- |
| Backend TypeScript build | Passed |
| Frontend TypeScript and Vite build | Passed |
| Dark-mode screenshot: desktop | Captured |
| Dark-mode screenshot: mobile | Captured |
| Authentication integration tests | Passed |
| Event integration tests | Passed |
| Booking integration tests | Passed |
| Health integration tests | Passed |
| Development database schema push | Passed |
| Database seed | Passed |

## Jest Integration Suite

Command: `npm test`

- Test suites: 4 passed, 4 total
- Tests: 20 passed, 20 total
- Snapshots: 0
- Duration: 27.735 seconds

The suite uses an isolated PostgreSQL database on port 6002 and covers registration and login, protected routes, admin authorization, event validation and CRUD, search filters, booking validation, price snapshots, cancellation, seat restoration, and concurrent final-seat booking attempts.
