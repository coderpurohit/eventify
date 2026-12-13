import type { Booking, BookingStatus, DashboardStats, Paginated } from '../types';
import { request } from './apiClient';

export const adminService = {
  async stats() {
    return (await request<DashboardStats>('/admin/stats')).data;
  },
  async bookings(params: { q?: string; status?: BookingStatus | ''; page?: number; limit?: number } = {}): Promise<Paginated<Booking>> {
    const { data, meta } = await request<Booking[]>('/admin/bookings', { query: { ...params } });
    return { items: data, meta: meta! };
  },
};
