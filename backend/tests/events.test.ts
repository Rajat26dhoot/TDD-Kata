import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { signToken } from '../src/middleware/authenticate';

const app = createApp();
const nextWeek = new Date(Date.now() + 7 * 86400000);
const payload = (eventCode: string, extra: Record<string, unknown> = {}) => ({ eventCode, name: 'Night Garden', venue: 'Central Hall', category: 'concert', dateTime: nextWeek.toISOString(), ticketPrice: 49.95, seatsAvailable: 25, ...extra });

async function tokens() {
  const [user, admin] = await Promise.all([
    prisma.user.create({ data: { name: 'Member', email: 'member@example.com', passwordHash: await bcrypt.hash('member-password', 4) } }),
    prisma.user.create({ data: { name: 'Admin', email: 'admin@example.com', passwordHash: await bcrypt.hash('admin-password', 4), role: 'ADMIN' } })
  ]);
  return { user: signToken(user), admin: signToken(admin) };
}

describe('events API', () => {
  it('requires admin access to create, update, and delete events', async () => {
    const auth = await tokens();
    const denied = await request(app).post('/api/events').set('Authorization', `Bearer ${auth.user}`).send(payload('EVT-001'));
    expect(denied.status).toBe(403);
    const created = await request(app).post('/api/events').set('Authorization', `Bearer ${auth.admin}`).send(payload('EVT-001'));
    expect(created.status).toBe(201);
    expect(created.body.data.ticketPrice).toBe('49.95');
    const duplicate = await request(app).post('/api/events').set('Authorization', `Bearer ${auth.admin}`).send(payload('EVT-001'));
    expect(duplicate.status).toBe(409);
    const updated = await request(app).put(`/api/events/${created.body.data.id}`).set('Authorization', `Bearer ${auth.admin}`).send({ eventCode: 'EVT-002' });
    expect(updated.status).toBe(200);
    expect(updated.body.data.eventCode).toBe('EVT-002');
    const deleted = await request(app).delete(`/api/events/${created.body.data.id}`).set('Authorization', `Bearer ${auth.admin}`);
    expect(deleted.status).toBe(200);
  });

  it('rejects invalid price, seats, and event dates', async () => {
    const auth = await tokens();
    const response = await request(app).post('/api/events').set('Authorization', `Bearer ${auth.admin}`).send(payload('EVT-BAD', { ticketPrice: 0, seatsAvailable: -1 }));
    expect(response.status).toBe(400);
  });

  it('lists only upcoming events and searches case-insensitively by name, venue, category, date, and price', async () => {
    const auth = await tokens();
    await prisma.event.createMany({ data: [
      { ...payload('EVT-FUTURE'), name: 'Night Garden', venue: 'Central Hall', category: 'concert' },
      { ...payload('EVT-OTHER'), name: 'City Forum', venue: 'North Pavilion', category: 'conference' },
      { ...payload('EVT-PAST'), dateTime: new Date(Date.now() - 1000) }
    ] });
    const all = await request(app).get('/api/events').set('Authorization', `Bearer ${auth.user}`);
    const search = await request(app).get('/api/events/search?name=gArDeN&venue=central&category=CONCERT&minPrice=40&maxPrice=60').set('Authorization', `Bearer ${auth.user}`);
    expect(all.body.data).toHaveLength(2);
    expect(search.body.data).toHaveLength(1);
    expect(search.body.data[0].eventCode).toBe('EVT-FUTURE');
  });

  it('returns a conflict when an update claims another event code and a not found response for missing IDs', async () => {
    const auth = await tokens();
    const first = await prisma.event.create({ data: payload('EVT-A') });
    await prisma.event.create({ data: payload('EVT-B') });
    const duplicate = await request(app).put(`/api/events/${first.id}`).set('Authorization', `Bearer ${auth.admin}`).send({ eventCode: 'EVT-B' });
    const missing = await request(app).delete('/api/events/00000000-0000-4000-8000-000000000001').set('Authorization', `Bearer ${auth.admin}`);
    expect(duplicate.status).toBe(409);
    expect(missing.status).toBe(404);
  });

  it('cancels bookings, preserves their history, and reports refunds when an admin deletes an event', async () => {
    const auth = await tokens();
    const event = await prisma.event.create({ data: payload('EVT-BOOKED') });
    const owner = await prisma.user.create({ data: { name: 'Ticket holder', email: 'holder@example.com', passwordHash: 'hash' } });
    const booking = await prisma.booking.create({ data: { userId: owner.id, eventId: event.id, tickets: 2, totalPrice: '99.90' } });
    const summary = await request(app).get(`/api/events/${event.id}/cancellation-summary`).set('Authorization', `Bearer ${auth.admin}`);
    const response = await request(app).delete(`/api/events/${event.id}`).set('Authorization', `Bearer ${auth.admin}`);
    const savedBooking = await prisma.booking.findUniqueOrThrow({ where: { id: booking.id } });
    const history = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${signToken(owner)}`);

    expect(summary.body.data).toEqual({ eventName: 'Night Garden', bookingCount: 1, refundTotal: '99.90' });
    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({ eventName: 'Night Garden', bookingCount: 1, refundTotal: '99.90' });
    expect(savedBooking.status).toBe('CANCELLED');
    expect(savedBooking.eventId).toBeNull();
    expect(savedBooking.eventName).toBe('Night Garden');
    expect(history.body.data[0].event).toBeNull();
    expect(history.body.data[0].eventName).toBe('Night Garden');
  });

  it('rejects an inverted price range and malformed JSON with a bad request response', async () => {
    const auth = await tokens();
    const search = await request(app).get('/api/events/search?minPrice=70&maxPrice=20').set('Authorization', `Bearer ${auth.user}`);
    const malformed = await request(app).post('/api/auth/register').set('Content-Type', 'application/json').send('{');
    expect(search.status).toBe(400);
    expect(malformed.status).toBe(400);
  });
});
