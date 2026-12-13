export type Role = 'USER' | 'ADMIN';
export type Category = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE';
export type EventStatus = 'UPCOMING' | 'SOLD_OUT' | 'PAST';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  createdAt: string;
}

/** Money values arrive as exact decimal strings (for example "1499.50"). */
export interface EventItem {
  id: string;
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: Category;
  dateTime: string;
  ticketPrice: string;
  availableSeats: number;
  imageUrl: string | null;
  status: EventStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BookingEvent {
  id: string;
  name: string;
  eventCode: string;
  venue: string;
  category: Category;
  dateTime: string;
  imageUrl: string | null;
}

export interface Booking {
  id: string;
  bookingReference: string;
  tickets: number;
  ticketPriceAtBooking: string;
  totalPrice: string;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  canCancel: boolean;
  event: BookingEvent;
  user?: { id: string; name: string; email: string };
}

export interface PageMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface Paginated<T> {
  items: T[];
  meta: PageMeta;
}

export interface BookingSummary {
  totalBookings: number;
  confirmedBookings: number;
  cancelledBookings: number;
  totalTickets: number;
}

export interface DashboardStats {
  totals: {
    totalEvents: number;
    totalBookings: number;
    confirmedBookings: number;
    ticketsSold: number;
    totalRevenue: string;
  };
  trend: { date: string; bookings: number; revenue: number }[];
  categoryDistribution: { category: Category; events: number }[];
  recentBookings: Booking[];
  upcomingEvents: EventItem[];
}

export interface EventQueryParams {
  q?: string;
  name?: string;
  venue?: string;
  category?: Category | '';
  dateFrom?: string;
  dateTo?: string;
  minPrice?: string;
  maxPrice?: string;
  availability?: 'available' | '';
  scope?: 'upcoming' | 'past' | 'all';
  sortBy?: 'date' | 'price' | 'name';
  order?: 'asc' | 'desc';
  page?: number;
  limit?: number;
}

/** Fields of the create/edit event form (strings, as typed by the admin). */
export interface EventPayload {
  eventCode: string;
  name: string;
  description: string;
  venue: string;
  category: Category;
  dateTime: string;
  ticketPrice: number;
  availableSeats?: number;
  imageUrl?: string;
}
