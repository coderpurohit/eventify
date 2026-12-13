import { z } from 'zod';

/**
 * The ticket count must be a real JSON number that is a whole number >= 1.
 * Strings such as "2" are rejected on purpose: be strict about money-related input.
 */
export const bookTicketsSchema = z.object({
  tickets: z
    .number({ required_error: 'Number of tickets is required', invalid_type_error: 'Tickets must be a number' })
    .int('Tickets must be a whole number')
    .min(1, 'Book at least 1 ticket')
    .max(100_000, 'Too many tickets requested'),
});

const blankToUndefined = (value: unknown) => (value === '' || value === null ? undefined : value);

export const bookingListQuerySchema = z.object({
  q: z.preprocess(blankToUndefined, z.string().trim().max(120).optional()),
  status: z.preprocess(blankToUndefined, z.enum(['CONFIRMED', 'CANCELLED']).optional()),
  page: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).default(1)),
  limit: z.preprocess(blankToUndefined, z.coerce.number().int().min(1).max(100).default(10)),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type BookingListQuery = z.infer<typeof bookingListQuerySchema>;
