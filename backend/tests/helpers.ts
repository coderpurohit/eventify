import bcrypt from 'bcrypt';
import { Event, EventCategory, Prisma, Role, User } from '@prisma/client';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../src/app';
import { prisma } from '../src/config/db';
import { env } from '../src/config/env';

export const app = createApp();
export const api = () => request(app);

export const DEFAULT_PASSWORD = 'Password123';

const DAY = 24 * 60 * 60 * 1000;
export const daysFromNow = (days: number) => new Date(Date.now() + days * DAY);

/** Empties every table between tests so each test starts from a known state. */
export async function resetDatabase() {
  await prisma.$executeRawUnsafe('TRUNCATE TABLE "Booking", "Event", "User" RESTART IDENTITY CASCADE');
}

let counter = 0;
const nextId = () => ++counter;

export async function createUser(overrides: Partial<{ name: string; email: string; role: Role }> = {}): Promise<User> {
  const n = nextId();
  return prisma.user.create({
    data: {
      name: overrides.name ?? `Test User ${n}`,
      email: overrides.email ?? `user${n}@example.com`,
      passwordHash: await bcrypt.hash(DEFAULT_PASSWORD, env.BCRYPT_ROUNDS),
      role: overrides.role ?? 'USER',
    },
  });
}

/** Signs a token directly, so most tests do not depend on the login endpoint. */
export function tokenFor(user: Pick<User, 'id' | 'role'>) {
  return jwt.sign({ role: user.role }, env.JWT_SECRET, { subject: user.id, expiresIn: '1h' });
}

export const bearer = (user: Pick<User, 'id' | 'role'>) => ({ Authorization: `Bearer ${tokenFor(user)}` });

export async function createEvent(
  overrides: Partial<{
    eventCode: string;
    name: string;
    description: string;
    venue: string;
    category: EventCategory;
    dateTime: Date;
    ticketPrice: string;
    availableSeats: number;
  }> = {},
): Promise<Event> {
  const n = nextId();
  return prisma.event.create({
    data: {
      eventCode: overrides.eventCode ?? `EVT-${n}`,
      name: overrides.name ?? `Test Event ${n}`,
      description: overrides.description ?? 'A perfectly good event used by the test suite.',
      venue: overrides.venue ?? 'Test Arena',
      category: overrides.category ?? 'CONCERT',
      dateTime: overrides.dateTime ?? daysFromNow(10),
      ticketPrice: new Prisma.Decimal(overrides.ticketPrice ?? '100.00'),
      availableSeats: overrides.availableSeats ?? 100,
    },
  });
}

/** Valid body for POST /api/events. */
export function validEventPayload(overrides: Record<string, unknown> = {}) {
  return {
    eventCode: `NEW-${nextId()}`,
    name: 'Brand New Event',
    description: 'Description that is long enough to pass validation.',
    venue: 'Grand Hall',
    category: 'CONFERENCE',
    dateTime: daysFromNow(20).toISOString(),
    ticketPrice: 250.5,
    availableSeats: 80,
    ...overrides,
  };
}

export const seatsOf = async (eventId: string) =>
  (await prisma.event.findUniqueOrThrow({ where: { id: eventId } })).availableSeats;
