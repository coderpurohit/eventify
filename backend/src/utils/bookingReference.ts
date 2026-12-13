import { randomBytes } from 'crypto';

// No 0/O/1/I so references are easy to read out loud.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Generates a reference like "EVT-7K3M9QXA". The database also enforces uniqueness. */
export function generateBookingReference(): string {
  const bytes = randomBytes(8);
  let code = '';
  for (const byte of bytes) {
    code += ALPHABET[byte % ALPHABET.length];
  }
  return `EVT-${code}`;
}

export const BOOKING_REFERENCE_PATTERN = /^EVT-[A-HJ-NP-Z2-9]{8}$/;
