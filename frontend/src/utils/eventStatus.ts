import type { EventItem } from '../types';

export type Tone = 'green' | 'amber' | 'red' | 'gray';

export interface Availability {
  label: string;
  tone: Tone;
  canBook: boolean;
  reason: string | null;
}

const LOW_SEATS = 20;

/** One place that decides how an event's availability is described and whether it can be booked. */
export function getAvailability(event: Pick<EventItem, 'status' | 'availableSeats'>): Availability {
  if (event.status === 'PAST') {
    return { label: 'Ended', tone: 'gray', canBook: false, reason: 'This event has already started, so booking is closed.' };
  }
  if (event.status === 'SOLD_OUT' || event.availableSeats <= 0) {
    return { label: 'Sold out', tone: 'red', canBook: false, reason: 'This event is sold out.' };
  }
  if (event.availableSeats <= LOW_SEATS) {
    return { label: `Only ${event.availableSeats} left`, tone: 'amber', canBook: true, reason: null };
  }
  return { label: 'Available', tone: 'green', canBook: true, reason: null };
}
