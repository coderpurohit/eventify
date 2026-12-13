/**
 * Development seed data. Run with: npm run seed
 * Re-runnable: it clears Eventify's tables first, so it refuses to run in production.
 * All event dates are relative to "now", so the demo never goes stale.
 */
import bcrypt from 'bcrypt';
import { EventCategory, Prisma, PrismaClient } from '@prisma/client';
import { generateBookingReference } from '../src/utils/bookingReference';

const prisma = new PrismaClient();

const DAY = 24 * 60 * 60 * 1000;
const photo = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=80`;

// Small deterministic random generator so every seed run produces the same demo data.
function seededRandom(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const random = seededRandom(2027);

/** Date `days` from now, at the given hour (local time of the machine running the seed). */
function at(days: number, hour: number, minute = 0) {
  const d = new Date(Date.now() + days * DAY);
  d.setHours(hour, minute, 0, 0);
  return d;
}

interface EventPlan {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: EventCategory;
  dateTime: Date;
  ticketPrice: number;
  capacity: number;
  /** Share of capacity already sold through confirmed bookings (1 = sold out). */
  sold: number;
  imageUrl: string;
}

const events: EventPlan[] = [
  // ---------- Concerts ----------
  {
    eventCode: 'CON-MIDNIGHT',
    name: 'Midnight Echoes: Live Orchestra Night',
    description:
      'A 60-piece orchestra performs reimagined film and pop classics under a canopy of moving light. Expect two acts and a short interval. Doors open ninety minutes before the show.',
    venue: 'NSCI Dome, Mumbai',
    category: 'CONCERT',
    dateTime: at(12, 19, 30),
    ticketPrice: 1999,
    capacity: 800,
    sold: 0.62,
    imageUrl: photo('photo-1501386761578-eac5c94b800a'),
  },
  {
    eventCode: 'CON-NEON27',
    name: 'Neon Skyline Music Festival',
    description:
      'Two stages, twelve artists and one long evening of indie, electronic and live bands. Food stalls, a silent-disco tent and free water refill points are included with every ticket.',
    venue: 'Jawaharlal Nehru Stadium, New Delhi',
    category: 'CONCERT',
    dateTime: at(27, 16, 0),
    ticketPrice: 2499,
    capacity: 2500,
    sold: 0.41,
    imageUrl: photo('photo-1459749411175-04bf5292ceea'),
  },
  {
    eventCode: 'CON-VELVET',
    name: 'The Velvet Strings: Unplugged',
    description:
      'An intimate acoustic evening with a six-piece string band. Limited seating keeps the room quiet and close, so every note carries.',
    venue: 'Phoenix Arena, Bengaluru',
    category: 'CONCERT',
    dateTime: at(6, 20, 0),
    ticketPrice: 1299.5,
    capacity: 220,
    sold: 1,
    imageUrl: photo('photo-1470229722913-7c0e2dbbafd3'),
  },
  {
    eventCode: 'CON-JAZZ',
    name: 'Sunset Jazz Under the Stars',
    description:
      'Open-air jazz on the lawn as the sun sets. Bring a blanket or hire a chair at the venue. Light bites and drinks are sold on site.',
    venue: 'Lodhi Gardens Amphitheatre, New Delhi',
    category: 'CONCERT',
    dateTime: at(19, 18, 0),
    ticketPrice: 899,
    capacity: 400,
    sold: 0.28,
    imageUrl: photo('photo-1540039155733-5bb30b53aa14'),
  },
  // ---------- Conferences ----------
  {
    eventCode: 'CNF-DEVSUM',
    name: 'DevSummit India 2027',
    description:
      'Two days of engineering talks, hands-on workshops and hallway conversations covering web platforms, developer tooling and reliability. Lunch and a conference kit are included.',
    venue: 'Bangalore International Exhibition Centre',
    category: 'CONFERENCE',
    dateTime: at(34, 9, 0),
    ticketPrice: 4500,
    capacity: 1200,
    sold: 0.55,
    imageUrl: photo('photo-1540575467063-178a50c2df87'),
  },
  {
    eventCode: 'CNF-PRODUCT',
    name: 'Product Leaders Forum',
    description:
      'A one-day forum for product managers and designers on research, roadmapping and shipping with small teams. Includes a networking dinner.',
    venue: 'HICC Novotel, Hyderabad',
    category: 'CONFERENCE',
    dateTime: at(15, 9, 30),
    ticketPrice: 3200,
    capacity: 350,
    sold: 0.74,
    imageUrl: photo('photo-1505373877841-8d25f7d46678'),
  },
  {
    eventCode: 'CNF-CLOUD',
    name: 'Cloud Native Connect',
    description:
      'Practical sessions on containers, observability and platform engineering from teams who run them in production.',
    venue: 'Taj Lands End, Mumbai',
    category: 'CONFERENCE',
    dateTime: at(48, 10, 0),
    ticketPrice: 3800,
    capacity: 600,
    sold: 0.18,
    imageUrl: photo('photo-1511578314322-379afb476865'),
  },
  {
    eventCode: 'CNF-FOUNDERS',
    name: 'Founders Collective Summit',
    description:
      'Early-stage founders meet operators and investors for talks, office hours and open-format roundtables.',
    venue: 'T-Hub, Hyderabad',
    category: 'CONFERENCE',
    dateTime: at(22, 10, 0),
    ticketPrice: 2800,
    capacity: 300,
    sold: 0.33,
    imageUrl: photo('photo-1781029711351-e915512bf69c'),
  },
  // ---------- Sports ----------
  {
    eventCode: 'SPT-DERBY',
    name: 'Metro Football Derby: Mumbai vs Kolkata',
    description:
      'The season-defining derby between the two city rivals. Gates open two hours before kick-off; bring a valid photo ID for entry.',
    venue: 'Salt Lake Stadium, Kolkata',
    category: 'SPORTS',
    dateTime: at(9, 19, 0),
    ticketPrice: 1200,
    capacity: 3000,
    sold: 0.83,
    imageUrl: photo('photo-1574629810360-7efbbe195018'),
  },
  {
    eventCode: 'SPT-MARATHON',
    name: 'City Night Marathon 2027',
    description:
      'A floodlit 10K and half-marathon through the old city. The entry ticket covers your race bib, timing chip, finisher medal and a post-race meal.',
    venue: 'Marine Drive, Mumbai',
    category: 'SPORTS',
    dateTime: at(41, 5, 0),
    ticketPrice: 750,
    capacity: 5000,
    sold: 0.36,
    imageUrl: photo('photo-1461896836934-ffe607ba8211'),
  },
  {
    eventCode: 'SPT-HOOPS',
    name: 'National Basketball Showcase',
    description:
      'Eight of the best teams in the country play knock-out games over one afternoon, with a slam-dunk contest at the break.',
    venue: 'Indira Gandhi Indoor Stadium, New Delhi',
    category: 'SPORTS',
    dateTime: at(17, 15, 0),
    ticketPrice: 950,
    capacity: 1500,
    sold: 0.47,
    imageUrl: photo('photo-1546519638-68e109498ffc'),
  },
  {
    eventCode: 'SPT-BADMINTON',
    name: 'Open Badminton Championship Finals',
    description:
      'Finals day of the open championship, with singles and doubles medal matches across the afternoon.',
    venue: 'Gachibowli Indoor Stadium, Hyderabad',
    category: 'SPORTS',
    dateTime: at(29, 14, 0),
    ticketPrice: 600,
    capacity: 1800,
    sold: 0.22,
    imageUrl: photo('photo-1626224583764-f87db24ac4ea'),
  },
  {
    eventCode: 'SPT-TENNIS',
    name: 'City Tennis Open: Finals Weekend',
    description:
      'Men’s and women’s singles finals on centre court, with a doubles showcase before the main matches. Gates open ninety minutes before the first match.',
    venue: 'R.K. Khanna Tennis Stadium, New Delhi',
    category: 'SPORTS',
    dateTime: at(31, 16, 0),
    ticketPrice: 1100,
    capacity: 2000,
    sold: 0.35,
    imageUrl: photo('photo-1554068865-24cecd4e34b8'),
  },
  // ---------- Theatre ----------
  {
    eventCode: 'THR-EMBER',
    name: 'The Last Ember: A Stage Play',
    description:
      'A new drama about three generations of one family gathered for a final winter. Runs about two hours with one interval. Recommended for ages 12 and above.',
    venue: 'Tata Theatre, NCPA Mumbai',
    category: 'THEATRE',
    dateTime: at(8, 19, 0),
    ticketPrice: 1500,
    capacity: 280,
    sold: 0.7,
    imageUrl: photo('photo-1503095396549-807759245b35'),
  },
  {
    eventCode: 'THR-MIDSUMMER',
    name: "A Midsummer Night's Dream",
    description:
      "A lively, modern-dress staging of Shakespeare's comedy with live music, directed for audiences new to the play.",
    venue: 'Prithvi Theatre, Mumbai',
    category: 'THEATRE',
    dateTime: at(24, 19, 30),
    ticketPrice: 850,
    capacity: 200,
    sold: 0.39,
    imageUrl: photo('photo-1507676184212-d03ab07a01bf'),
  },
  {
    eventCode: 'THR-SWAN',
    name: 'Swan Lake: Ballet Gala',
    description:
      "A gala performance of Tchaikovsky's Swan Lake by a visiting company, with live orchestra accompaniment.",
    venue: 'Siri Fort Auditorium, New Delhi',
    category: 'THEATRE',
    dateTime: at(36, 18, 30),
    ticketPrice: 2200,
    capacity: 450,
    sold: 0.25,
    imageUrl: photo('photo-1518998053901-5348d3961a04'),
  },
  {
    eventCode: 'THR-IMPROV',
    name: 'Laugh Riot: Improv Comedy Night',
    description:
      'A fast, unscripted evening of improv built entirely from suggestions shouted by the audience. Come ready to take part, or sit back and watch.',
    venue: 'Rangashankara, Bengaluru',
    category: 'THEATRE',
    dateTime: at(4, 20, 30),
    ticketPrice: 500,
    capacity: 150,
    sold: 0.88,
    imageUrl: photo('photo-1507676184212-d03ab07a01bf'),
  },
  // ---------- Past events (keep admin history and the "past" state realistic) ----------
  {
    eventCode: 'CON-ARCHIVE',
    name: 'Monsoon Sessions: Indie Showcase',
    description: 'A showcase evening for emerging independent bands. This event has finished.',
    venue: 'Blue Frog, Mumbai',
    category: 'CONCERT',
    dateTime: at(-9, 20, 0),
    ticketPrice: 700,
    capacity: 300,
    sold: 0.8,
    imageUrl: photo('photo-1470229722913-7c0e2dbbafd3'),
  },
  {
    eventCode: 'CNF-ARCHIVE',
    name: 'Data Engineering Day',
    description: 'A one-day conference on data platforms and pipelines. This event has finished.',
    venue: 'Chennai Trade Centre',
    category: 'CONFERENCE',
    dateTime: at(-16, 9, 0),
    ticketPrice: 2500,
    capacity: 400,
    sold: 0.65,
    imageUrl: photo('photo-1505373877841-8d25f7d46678'),
  },
];

const customerNames = [
  { name: 'Aarav Mehta', email: 'aarav@example.com' },
  { name: 'Meera Nair', email: 'meera@example.com' },
  { name: 'Rohan Kapoor', email: 'rohan@example.com' },
  { name: 'Ishita Rao', email: 'ishita@example.com' },
];

async function main() {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed: this script deletes all data and must not run in production.');
  }

  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();

  const rounds = 10;
  const admin = await prisma.user.create({
    data: {
      name: 'Eventify Admin',
      email: 'admin@eventify.dev',
      passwordHash: await bcrypt.hash('Admin@12345', rounds),
      role: 'ADMIN',
    },
  });
  const customerHash = await bcrypt.hash('Customer@123', rounds);
  const customers = await Promise.all(
    customerNames.map((c) => prisma.user.create({ data: { ...c, passwordHash: customerHash, role: 'USER' } })),
  );

  let bookingCount = 0;
  for (const plan of events) {
    const price = new Prisma.Decimal(plan.ticketPrice.toFixed(2));
    const eventId = await createEvent(plan, price);
    const target = Math.floor(plan.capacity * plan.sold);
    const eventDate = plan.dateTime.getTime();
    const now = Date.now();

    // Bookings happened some time in the last 29 days, and always before the event itself.
    const latest = Math.min(now, eventDate - DAY / 2);
    const earliest = Math.min(now - 29 * DAY, latest - DAY);
    const randomBookingTime = () => new Date(earliest + random() * (latest - earliest));

    let sold = 0;
    while (sold < target) {
      const tickets = Math.min(1 + Math.floor(random() * 4), target - sold);
      await prisma.booking.create({
        data: {
          bookingReference: generateBookingReference(),
          userId: customers[Math.floor(random() * customers.length)].id,
          eventId,
          tickets,
          ticketPriceAtBooking: price,
          totalPrice: price.mul(tickets),
          status: 'CONFIRMED',
          bookedAt: randomBookingTime(),
        },
      });
      sold += tickets;
      bookingCount++;
    }

    // A couple of cancelled bookings on busier events: their seats were returned, so they do not reduce availability.
    const cancelledExtra = plan.sold > 0.5 && plan.sold < 1 && eventDate > now ? 2 : 0;
    for (let i = 0; i < cancelledExtra; i++) {
      const bookedAt = randomBookingTime();
      const tickets = 1 + Math.floor(random() * 3);
      await prisma.booking.create({
        data: {
          bookingReference: generateBookingReference(),
          userId: customers[Math.floor(random() * customers.length)].id,
          eventId,
          tickets,
          ticketPriceAtBooking: price,
          totalPrice: price.mul(tickets),
          status: 'CANCELLED',
          bookedAt,
          cancelledAt: new Date(Math.min(now, bookedAt.getTime() + DAY)),
        },
      });
      bookingCount++;
    }

    await prisma.event.update({
      where: { eventCode: plan.eventCode },
      data: { availableSeats: plan.capacity - sold },
    });
  }

  console.log(
    `Seeded ${customers.length + 1} users, ${events.length} events and ${bookingCount} bookings (admin: ${admin.email}).`,
  );
}

async function createEvent(plan: EventPlan, price: Prisma.Decimal): Promise<string> {
  const event = await prisma.event.create({
    data: {
      eventCode: plan.eventCode,
      name: plan.name,
      description: plan.description,
      venue: plan.venue,
      category: plan.category,
      dateTime: plan.dateTime,
      ticketPrice: price,
      availableSeats: plan.capacity, // reduced after the bookings below are created
      imageUrl: plan.imageUrl,
    },
  });
  return event.id;
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());