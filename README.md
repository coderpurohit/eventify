# Eventify

Eventify is a full-stack event ticket booking system: customers browse upcoming concerts, conferences, sports and theatre, book tickets and cancel them before the event starts, while admins manage events, seats and see how sales are going.

It was built for the Incubyte *TDD Kata: Event Ticket Booking System* assessment.

> **Status note for reviewers.** Everything described below is implemented in this repository. See [Test report](#test-report) and [Screenshots](#screenshots) for exactly what has and has not been generated, and [docs/PROGRESS.md](docs/PROGRESS.md) for how each part was verified.

## Contents

1. [Features](#features)
2. [Technology stack](#technology-stack)
3. [Architecture](#architecture)
4. [Database structure](#database-structure)
5. [How overbooking is prevented](#how-overbooking-is-prevented)
6. [API reference](#api-reference)
7. [Getting started](#getting-started)
8. [Environment variables](#environment-variables)
9. [Testing](#testing)
10. [Test report](#test-report)
11. [Screenshots](#screenshots)
12. [Project layout](#project-layout)
13. [My AI Usage](#my-ai-usage)

## Features

**Customers**
- Register and log in (password strength meter, show/hide password, validation, loading and error states).
- Explore upcoming events with a hero search, category tabs, filters (name, venue, category, date range, min/max price), sorting by date or price, pagination, loading skeletons and empty states.
- Event details with a ticket quantity selector and live total. Booking is disabled for sold-out and past events, and requires login.
- Checkout summary, booking confirmation with a unique booking reference, and **My Bookings** with summary tiles, status filter and a cancel dialog. Cancellation is offered only while it is allowed.
- Profile page and logout.

**Admins** (separate layout with a sidebar)
- Dashboard: events, bookings, tickets sold and revenue (confirmed bookings only), 30-day booking and revenue trends, category distribution, recent bookings, upcoming events.
- Manage events: search, category and time filters, pagination, create, edit, delete, add seats (modal with a live preview) and view details.
- Bookings: every customer booking with search, status filter and pagination.

**Rules enforced by the API** (each has automated tests)
- Event codes are unique (case-insensitive). Ticket counts must be whole numbers of at least 1 and no more than the seats left.
- Past events cannot be booked. A booking stores user, event, tickets, price at booking time, total, timestamp and status.
- Only the owner can cancel, only before the event starts, never twice. Cancelling returns the seats.
- Changing an event's price never changes old bookings.
- Public registration always creates a customer. Admin accounts come from the seed only.

## Technology stack

| Area | Choice |
| --- | --- |
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, React Router, Lucide React, Recharts, Inter font |
| Backend | Node.js, Express, TypeScript, REST |
| Database | PostgreSQL with Prisma ORM and migrations |
| Auth | JWT (jsonwebtoken) and bcrypt |
| Validation | Zod |
| Tests | Jest and Supertest against a real PostgreSQL test database |

No Redis, queues or payment gateway: the brief asks for booking, not payments, and none are needed.

## Architecture

```
React SPA  ──HTTP/JSON──▶  Express API  ──Prisma──▶  PostgreSQL
 (Vite)                    routes → controllers → services
```

- **Backend** (`backend/src`): `routes` map URLs to `controllers`; controllers are thin (parse with a Zod schema, call a service, send a response); `services` hold all business rules; `middleware` handles JWT auth, role checks and the single error handler; `validators` are the Zod schemas; `utils` has small helpers. Every response is `{ success, data, meta? }` or `{ success: false, error: { code, message, details? } }`.
- **Frontend** (`frontend/src`): `services` is the only code that calls `fetch` (one API client with the base URL from an env variable, bearer token and typed errors); `contexts` hold auth and toasts; `pages` and `layouts` are screens; `components` are reusable pieces; protected and admin-only routes redirect appropriately.
- Browsing events is public. Booking, bookings and profile need a login. Admin routes need the `ADMIN` role, checked on the server on every request (the user is re-loaded from the database, so role changes and deleted users take effect immediately).

## Database structure

```
User 1 ───< Booking >─── 1 Event
```

| Table | Important columns |
| --- | --- |
| `User` | `id`, `name`, `email` (unique), `passwordHash`, `role` (`USER`/`ADMIN`), timestamps |
| `Event` | `id`, `eventCode` (unique), `name`, `description`, `venue`, `category` (`CONCERT`/`CONFERENCE`/`SPORTS`/`THEATRE`), `dateTime`, `ticketPrice` DECIMAL(10,2), `availableSeats`, `imageUrl`, timestamps |
| `Booking` | `id`, `bookingReference` (unique), `userId`, `eventId`, `tickets`, `ticketPriceAtBooking` DECIMAL(10,2), `totalPrice` DECIMAL(12,2), `status` (`CONFIRMED`/`CANCELLED`), `bookedAt`, `cancelledAt` |

Indexes on `Event(dateTime)`, `Event(category)`, `Event(venue)`, `Booking(userId, bookedAt)`, `Booking(eventId)`, `Booking(status)`. Foreign keys are `ON DELETE RESTRICT`. The migration also adds CHECK constraints (`availableSeats >= 0`, `ticketPrice >= 0`, `tickets > 0`, `totalPrice >= 0`) so the database itself refuses an oversold event. Money is `Decimal` end to end and travels through the API as an exact string such as `"1499.50"`.

The schema is in `backend/prisma/schema.prisma`; the SQL is in `backend/prisma/migrations/`.

## How overbooking is prevented

Booking never does "read the seats, then write the seats". It is one conditional update inside a transaction:

```sql
UPDATE "Event"
SET "availableSeats" = "availableSeats" - :tickets
WHERE "id" = :eventId
  AND "availableSeats" >= :tickets
  AND "dateTime" > now();          -- not started yet
```

If no row was updated the request is rejected, and the code then looks up why (not found, already started, sold out, not enough seats) to return a precise message. If a row was updated, the booking is inserted in the same transaction using the price read under that row lock. Two buyers fighting for the last seat are serialised by PostgreSQL: the second one re-checks the condition against the new seat count and fails.

Cancellation is guarded the same way: a single `UPDATE ... WHERE status = 'CONFIRMED' AND userId = :me AND event not started` flips the status; only the request that really changed the row then adds the seats back (`increment`), in the same transaction. Six simultaneous cancel requests restore the seats exactly once. Time checks run in UTC inside SQL, so they do not depend on the server's time zone.

The booking and cancel statements were also executed against a real PostgreSQL 16 server, including 20 parallel single-ticket bookings against 5 seats, to confirm the seat count ends at exactly 0 and never goes negative.

## API reference

Base URL: `http://localhost:4000/api`. Send `Authorization: Bearer <token>` where a lock is shown.

| Method & path | Access | Description |
| --- | --- | --- |
| `GET /health` | public | Liveness check |
| `POST /auth/register` | public | `{ name, email, password }` → `{ user, token }`. Role is always `USER` |
| `POST /auth/login` | public | `{ email, password }` → `{ user, token }` |
| `GET /auth/me` | 🔒 user | Current profile |
| `GET /events` | public | Upcoming events (paginated). Admins may pass `scope=past\|all` |
| `GET /events/search` | public | Same, with filters (below) |
| `GET /events/:id` | public | One event, including derived `status` (`UPCOMING`, `SOLD_OUT`, `PAST`) |
| `POST /events` | 🔒 admin | Create an event |
| `PUT /events/:id` | 🔒 admin | Partial update (seats cannot be changed here) |
| `DELETE /events/:id` | 🔒 admin | Delete (refused while confirmed bookings exist) |
| `POST /events/:id/add-seats` | 🔒 admin | `{ "seats": 50 }` |
| `POST /events/:id/book` | 🔒 user | `{ "tickets": 2 }` → booking |
| `GET /bookings/me` | 🔒 user | My bookings, newest first, plus `summary`. Query: `status`, `page`, `limit` |
| `GET /bookings/:id` | 🔒 owner or admin | One booking |
| `POST /bookings/:id/cancel` | 🔒 owner | Cancel and return seats |
| `GET /admin/stats` | 🔒 admin | Dashboard numbers, trends, category split, recent bookings, upcoming events |
| `GET /admin/bookings` | 🔒 admin | All bookings. Query: `q`, `status`, `page`, `limit` |

**Event filters** (`/events` and `/events/search`): `q` (name, venue or code), `name`, `venue`, `category`, `dateFrom`, `dateTo` (ISO date-times), `minPrice`, `maxPrice`, `availability=available`, `sortBy=date|price|name`, `order=asc|desc`, `page`, `limit` (max 50).

**Create event body**

```json
{
  "eventCode": "CON-ORCH27",
  "name": "Midnight Echoes",
  "description": "At least ten characters.",
  "venue": "NSCI Dome, Mumbai",
  "category": "CONCERT",
  "dateTime": "2027-03-21T14:00:00.000Z",
  "ticketPrice": 1999,
  "availableSeats": 800,
  "imageUrl": "https://example.com/photo.jpg"
}
```

**Errors** use stable codes: `VALIDATION_ERROR` (400), `INVALID_TOKEN` / `UNAUTHORIZED` (401), `FORBIDDEN` (403), `EVENT_NOT_FOUND` / `BOOKING_NOT_FOUND` (404), `DUPLICATE_EVENT_CODE` / `EMAIL_TAKEN` / `INSUFFICIENT_SEATS` / `SOLD_OUT` / `ALREADY_CANCELLED` / `EVENT_HAS_BOOKINGS` (409), `EVENT_ALREADY_STARTED` / `CANNOT_CANCEL_AFTER_START` (400).

## Getting started

Requirements: Node.js 18.18+ (20+ recommended), npm, PostgreSQL 14+.

### 1. Database

```bash
createdb eventify
createdb eventify_test        # used only by the automated tests
```

Use any PostgreSQL role you like; the examples assume user `eventify` with password `eventify` (`CREATE ROLE eventify LOGIN PASSWORD 'eventify' CREATEDB;`).

### 2. Backend

```bash
cd backend
npm install
cp .env.example .env              # then edit DATABASE_URL and JWT_SECRET
npx prisma migrate deploy         # applies the migrations in prisma/migrations
npm run seed                      # demo data (development only)
npm run dev                       # http://localhost:4000/api
```

### 3. Frontend

```bash
cd frontend
npm install
cp .env.example .env              # VITE_API_URL=http://localhost:4000/api
npm run dev                       # http://localhost:5173
```

Production builds: `npm run build` in each folder (the backend then starts with `npm start`; the frontend output in `frontend/dist` is static).

### Development logins (created by the seed, local use only)

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@eventify.dev` | `Admin@12345` |
| Customer | `aarav@example.com` (also `meera@`, `rohan@`, `ishita@`) | `Customer@123` |

The seed deletes existing data and refuses to run when `NODE_ENV=production`. These credentials exist only for development. Never use them anywhere real.

The seed creates 18 events (4 concerts, 4 conferences, 4 sports, 4 theatre, plus 2 finished events), one sold-out event, and a spread of confirmed and cancelled bookings over the last 30 days so the dashboard charts are meaningful. Event photos are loaded from Unsplash; if an image cannot load, the UI shows a category placeholder instead.

## Environment variables

**`backend/.env`** (see `.env.example`)

| Variable | Purpose | Default |
| --- | --- | --- |
| `DATABASE_URL` | PostgreSQL connection string | required |
| `JWT_SECRET` | Signing secret, at least 16 characters | required |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `PORT` | API port | `4000` |
| `CORS_ORIGIN` | Comma-separated allowed browser origins | `http://localhost:5173` |
| `BCRYPT_ROUNDS` | Password hashing cost | `10` |
| `NODE_ENV` | `development`, `test` or `production` | `development` |

**`frontend/.env`**: `VITE_API_URL`, the API base URL including `/api`.

`.env` files are git-ignored; only the `.example` files are committed.

## Testing

The tests run against a **real PostgreSQL database** (not mocks), because overbooking and cancellation correctness depend on database behaviour.

```bash
cd backend
createdb eventify_test                  # once
npm test                                # runs the migrations on the test DB, then all suites
npm run test:coverage                   # with a coverage table
npm run test:report                     # coverage + writes test-report/TEST_REPORT.md
```

`npm test` reads `backend/.env.test` if you create one, otherwise `.env.test.example`. For safety the suite refuses to run unless the database name contains `test`, because it empties every table between tests.

What is covered (backend):

- **Auth:** registration, duplicate email, role escalation attempt, weak password, login, wrong credentials (same error for unknown email), missing/garbage/orphaned tokens, admin authorisation on every admin endpoint.
- **Events:** create, duplicate code (create and update), validation, partial update that preserves other fields, seats not editable through PUT, delete (and refusal when confirmed bookings exist), add-seats, search by name/venue/category/date range/price range, combined filters, sorting, pagination.
- **Bookings:** successful booking and stored record, exact decimal totals, price snapshot surviving price edits, invalid quantities, insufficient seats, exact sell-out, past events, ownership, cancel-after-start, double cancel, seat restoration, **concurrent bookings** (15 buyers for 5 seats; mixed quantities; booking racing a cancellation; six simultaneous cancels).
- **Admin:** stats count revenue from confirmed bookings only; bookings list with search and status filter.
- **Unit:** validators, event status rules, booking reference format.

## Test report

`npm run test:report` produces `backend/test-report/TEST_REPORT.md` (suite and test results plus coverage) from a real run. That folder is git-ignored by default because it is generated output.

**No pass/fail numbers are written into this README on purpose.** The code in this repository was produced in an environment where packages could not be installed, so the Jest suite has not been executed yet and I will not quote results that were not produced. Run the commands above, then copy the generated report into `docs/TEST_REPORT.md` and commit it before submitting.

## Screenshots

The [`screenshots/`](screenshots) folder is where real screenshots of the running application belong (explore, event details, checkout, confirmation, my bookings, admin dashboard, admin events). None are included yet because the application could not be launched where this code was written. After running it locally, add the images and reference them here.

## Project layout

```
backend/
  prisma/            schema.prisma, migrations/, seed.ts
  src/               config, controllers, middleware, routes, services, validators, utils, app.ts, server.ts
  tests/             auth, events, bookings, admin and unit tests + helpers
frontend/
  src/               components, pages (+ pages/admin), layouts, services, hooks, contexts, types, utils
docs/PROGRESS.md     what is done and how each part was verified
prompts/             original AI chat exports (see prompts/README.md)
screenshots/         real screenshots go here
CLAUDE.md            short project context for AI coding sessions
```

## My AI Usage

> **Author: please review and edit this section before submitting.** The assessment requires it to be in your own words and to match what you actually did. The factual description of the AI's contribution below is accurate; the list of things you still need to do yourself is deliberately left for you to complete honestly.

**Tools used.** Claude (Anthropic), working as an agentic coding assistant in a single session, from the project brief and the assessment PDF. Every commit that includes AI-written code carries a `Co-authored-by: Claude <noreply@anthropic.com>` trailer.

**How Claude contributed**

- Read the assessment PDF and the project brief and chose the architecture (thin controllers, services for business rules, Zod validation, Prisma).
- Wrote the Prisma schema, the SQL migration (including CHECK constraints), the seed script, the REST API, and the Jest/Supertest suites. Tests for each area were committed before the code that satisfies them, so the history reads test-first.
- Designed the overbooking protection (single conditional `UPDATE` in a transaction) and the cancellation guard, and wrote the concurrency tests.
- Built the React frontend: design system, customer flow, admin dashboard and tables.
- Verification it performed: ran the migration and the booking, cancel and dashboard SQL against a real PostgreSQL 16 server (including parallel statements and a non-UTC session time zone); executed the validators and helpers directly; syntax-checked and import-checked every frontend file and type-checked the frontend's own code against stubbed library types.

**What was *not* verified by Claude.** The package registry was unreachable, so Express, Prisma Client, Jest, Vite and the other dependencies were never installed and the Jest suites, the API under HTTP, and the frontend in a browser were not run. Running them is the first thing to do.

**Impact on my workflow.** *(Write your own reflection here: for example how much time the AI saved on boilerplate and tests, where its first draft needed correcting, and what you learned about the booking concurrency design.)*

**What I reviewed, tested and improved myself.** *(List only what you really did: running the suite, reading the booking service line by line, trying the app in a browser, fixing issues you found. Be ready to explain `bookingService.ts` in the interview.)*

AI chat history is stored unedited in [`prompts/`](prompts).
