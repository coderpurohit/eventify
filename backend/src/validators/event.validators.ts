import { z } from 'zod';

export const EVENT_CATEGORIES = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'] as const;

/** Turns '' and undefined into undefined so optional query params can be left blank. */
const blankToUndefined = (value: unknown) => (value === '' || value === null ? undefined : value);

const hasAtMostTwoDecimals = (value: number) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-6;

const eventCode = z
  .string({ required_error: 'Event code is required' })
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9-]{2,19}$/, 'Event code must be 3-20 characters: letters, numbers and dashes');

const ticketPrice = z
  .number({ required_error: 'Ticket price is required', invalid_type_error: 'Ticket price must be a number' })
  .min(0, 'Ticket price cannot be negative')
  .max(1_000_000, 'Ticket price is too large')
  .refine(hasAtMostTwoDecimals, 'Ticket price can have at most 2 decimal places');

const dateTime = z.coerce.date({ invalid_type_error: 'Enter a valid date and time' });

const imageUrl = z.preprocess(
  blankToUndefined,
  z.string().trim().url('Cover image must be a valid URL').max(2048).optional(),
);

const eventFields = {
  eventCode,
  name: z.string({ required_error: 'Event name is required' }).trim().min(3, 'Name must be at least 3 characters').max(120),
  description: z
    .string({ required_error: 'Description is required' })
    .trim()
    .min(10, 'Description must be at least 10 characters')
    .max(5000),
  venue: z.string({ required_error: 'Venue is required' }).trim().min(2, 'Venue is required').max(160),
  category: z.enum(EVENT_CATEGORIES, { errorMap: () => ({ message: 'Choose a valid category' }) }),
  ticketPrice,
  imageUrl,
};

export const createEventSchema = z.object({
  ...eventFields,
  dateTime: dateTime.refine((d) => d.getTime() > Date.now(), 'Event must be scheduled in the future'),
  availableSeats: z
    .number({ required_error: 'Seats are required', invalid_type_error: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .min(0, 'Seats cannot be negative')
    .max(1_000_000),
});

// Seat counts are intentionally NOT editable here (use add-seats), because a plain
// "set seats = X" could overwrite bookings that happened in the meantime.
export const updateEventSchema = z
  .object({ ...eventFields, dateTime })
  .partial()
  .refine((data) => Object.keys(data).length > 0, 'Provide at least one field to update');

export const addSeatsSchema = z.object({
  seats: z
    .number({ required_error: 'Seats are required', invalid_type_error: 'Seats must be a number' })
    .int('Seats must be a whole number')
    .min(1, 'Add at least 1 seat')
    .max(100_000),
});

const optionalNumber = (label: string) =>
  z.preprocess(blankToUndefined, z.coerce.number({ invalid_type_error: `${label} must be a number` }).min(0).optional());

const optionalDate = (label: string) =>
  z.preprocess(blankToUndefined, z.coerce.date({ invalid_type_error: `${label} must be a valid date` }).optional());

const optionalText = z.preprocess(blankToUndefined, z.string().trim().max(120).optional());

/** Query string for GET /api/events and GET /api/events/search. */
export const eventQuerySchema = z
  .object({
    q: optionalText, // matches name, venue or event code
    name: optionalText,
    venue: optionalText,
    category: z.preprocess(
      (v) => (typeof v === 'string' ? blankToUndefined(v.toUpperCase()) : v),
      z.enum(EVENT_CATEGORIES).optional(),
    ),
    dateFrom: optionalDate('dateFrom'),
    dateTo: optionalDate('dateTo'),
    minPrice: optionalNumber('minPrice'),
    maxPrice: optionalNumber('maxPrice'),
    availability: z.preprocess(blankToUndefined, z.enum(['available']).optional()),
    scope: z.preprocess(blankToUndefined, z.enum(['upcoming', 'past', 'all']).default('upcoming')),
    sortBy: z.preprocess(blankToUndefined, z.enum(['date', 'price', 'name']).default('date')),
    order: z.preprocess(blankToUndefined, z.enum(['asc', 'desc']).default('asc')),
    page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).default(1)),
    limit: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(50).default(12)),
  })
  .refine((v) => v.minPrice === undefined || v.maxPrice === undefined || v.minPrice <= v.maxPrice, {
    message: 'Minimum price cannot be greater than maximum price',
    path: ['minPrice'],
  })
  .refine((v) => v.dateFrom === undefined || v.dateTo === undefined || v.dateFrom <= v.dateTo, {
    message: 'Start date cannot be after end date',
    path: ['dateFrom'],
  });

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type EventQuery = z.infer<typeof eventQuerySchema>;
