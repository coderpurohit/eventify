import type { Booking, EventItem, EventPayload, EventQueryParams, Paginated } from '../types';
import { request } from './apiClient';

const FILTER_KEYS: (keyof EventQueryParams)[] = ['q', 'name', 'venue', 'category', 'dateFrom', 'dateTo', 'minPrice', 'maxPrice', 'availability'];

export const eventService = {
  /** Uses the search endpoint when filters are present, the plain list otherwise. */
  async list(params: EventQueryParams = {}): Promise<Paginated<EventItem>> {
    const hasFilters = FILTER_KEYS.some((key) => params[key]);
    const { data, meta } = await request<EventItem[]>(hasFilters ? '/events/search' : '/events', {
      query: { ...params },
    });
    return { items: data, meta: meta! };
  },
  async get(id: string) {
    return (await request<EventItem>(`/events/${id}`)).data;
  },
  async create(payload: EventPayload) {
    return (await request<EventItem>('/events', { method: 'POST', body: payload })).data;
  },
  async update(id: string, payload: Partial<EventPayload>) {
    return (await request<EventItem>(`/events/${id}`, { method: 'PUT', body: payload })).data;
  },
  async remove(id: string) {
    await request<{ message: string }>(`/events/${id}`, { method: 'DELETE' });
  },
  async addSeats(id: string, seats: number) {
    return (await request<EventItem>(`/events/${id}/add-seats`, { method: 'POST', body: { seats } })).data;
  },
  async book(id: string, tickets: number) {
    return (await request<Booking>(`/events/${id}/book`, { method: 'POST', body: { tickets } })).data;
  },
};
