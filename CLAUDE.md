# Eventify: project context

Event ticket booking system for the Incubyte TDD kata. Monorepo:

- `backend/`: Node + Express + TypeScript, Prisma + PostgreSQL, JWT + bcrypt, Zod, Jest + Supertest.
- `frontend/`: React + TypeScript + Vite + Tailwind CSS + React Router + Recharts + Lucide.

## Commands
- Backend: `cd backend && npm i && cp .env.example .env && npx prisma migrate deploy && npm run seed && npm run dev`
- Backend tests (needs a Postgres DB whose name contains "test"): `npm test`, `npm run test:report`
- Frontend: `cd frontend && npm i && cp .env.example .env && npm run dev`

## Rules that matter
- Seats change ONLY through atomic SQL: conditional `UPDATE ... WHERE availableSeats >= n` (book) and a status-guarded `UPDATE` plus `increment` (cancel), both inside one transaction. Never read-then-write. See `backend/src/services/bookingService.ts`.
- Money is `Decimal` in the DB and an exact string in the API. Bookings snapshot `ticketPriceAtBooking`.
- Times are stored and compared in UTC (`NOW() AT TIME ZONE 'UTC'` in raw SQL).
- Public registration is always role USER; admins come from the seed only.
- Controllers stay thin: parse with Zod, call a service, send `{ success, data, meta? }`. Errors go through `middleware/errorHandler.ts`.
- Tests are written before the matching implementation. Never weaken a test to make it pass.
- Never invent screenshots, test results or AI chat history. `prompts/` holds real exports only.

## Status
See `docs/PROGRESS.md`.
