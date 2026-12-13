const API_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api';

export type EventItem = {
  id: string; eventCode: string; name: string; venue: string; category: string;
  dateTime: string; ticketPrice: string; seatsAvailable: number;
};
export type Booking = {
  id: string; eventId: string | null; tickets: number; totalPrice: string; bookedAt: string;
  status: 'CONFIRMED' | 'CANCELLED'; event: EventItem | null;
  eventName: string | null; eventVenue: string | null; eventDateTime: string | null;
};
export type EventCancellationSummary = { eventName: string; bookingCount: number; refundTotal: string };
export type Session = { token: string; user: { id: string; name: string; email: string; role: 'USER' | 'ADMIN' } };

export async function api<T>(path: string, options: RequestInit = {}, token?: string): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers }
  });
  if (response.status === 204) return undefined as T;
  const body = await response.json();
  if (!response.ok) throw new Error(body.error?.message ?? 'Something went wrong');
  return body.data as T;
}
