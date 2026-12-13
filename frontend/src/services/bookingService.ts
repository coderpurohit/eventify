import type { Booking, BookingStatus, BookingSummary, Paginated } from '../types';
import { request } from './apiClient';

export const bookingService = {
  async mine(params: { status?: BookingStatus | ''; page?: number; limit?: number } = {}) {
    const { data, meta, summary } = await request<Booking[]>('/bookings/me', { query: { ...params } });
    return { items: data, meta: meta!, summary: summary as BookingSummary };
  },
  async get(id: string) {
    return (await request<Booking>(`/bookings/${id}`)).data;
  },
  async cancel(id: string) {
    return (await request<Booking>(`/bookings/${id}/cancel`, { method: 'POST' })).data;
  },
};

export type { Paginated };
