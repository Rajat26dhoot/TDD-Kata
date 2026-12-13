import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { signToken } from '../src/middleware/authenticate';

const app = createApp();
async function setupEvent(seatsAvailable = 5) {
  const [owner, other, admin] = await Promise.all([
    prisma.user.create({ data: { name: 'Owner', email: 'owner@example.com', passwordHash: await bcrypt.hash('pass-owner-123', 4) } }),
    prisma.user.create({ data: { name: 'Other', email: 'other@example.com', passwordHash: await bcrypt.hash('pass-other-123', 4) } }),
    prisma.user.create({ data: { name: 'Admin', email: 'admin@example.com', passwordHash: await bcrypt.hash('pass-admin-123', 4), role: 'ADMIN' } })
  ]);
  const event = await prisma.event.create({ data: { eventCode: `EVT-${Date.now()}-${Math.random()}`, name: 'Future Lights', venue: 'Open Air', category: 'concert', dateTime: new Date(Date.now() + 86400000), ticketPrice: '32.50', seatsAvailable } });
  return { owner: signToken(owner), other: signToken(other), admin: signToken(admin), ownerId: owner.id, event };
}

describe('booking and seat management API', () => {
  it('books seats atomically and stores the booking price snapshot', async () => {
    const auth = await setupEvent(5);
    const response = await request(app).post(`/api/events/${auth.event.id}/book`).set('Authorization', `Bearer ${auth.owner}`).send({ tickets: 2 });
    const event = await prisma.event.findUniqueOrThrow({ where: { id: auth.event.id } });
    expect(response.status).toBe(201);
    expect(response.body.data.totalPrice).toBe('65');
    expect(event.seatsAvailable).toBe(3);
  });

  it('rejects invalid counts, sold-out requests, and past events without changing seats', async () => {
    const auth = await setupEvent(1);
    const zero = await request(app).post(`/api/events/${auth.event.id}/book`).set('Authorization', `Bearer ${auth.owner}`).send({ tickets: 0 });
    const tooMany = await request(app).post(`/api/events/${auth.event.id}/book`).set('Authorization', `Bearer ${auth.owner}`).send({ tickets: 2 });
    await prisma.event.update({ where: { id: auth.event.id }, data: { dateTime: new Date(Date.now() - 1000) } });
    const past = await request(app).post(`/api/events/${auth.event.id}/book`).set('Authorization', `Bearer ${auth.owner}`).send({ tickets: 1 });
    const event = await prisma.event.findUniqueOrThrow({ where: { id: auth.event.id } });
    expect([zero.status, tooMany.status, past.status]).toEqual([400, 400, 400]);
    expect(event.seatsAvailable).toBe(1);
  });

  it('reports missing events and missing seat update targets', async () => {
    const auth = await setupEvent(1);
    await prisma.event.delete({ where: { id: auth.event.id } });
    const missingBooking = await request(app).post(`/api/events/${auth.event.id}/book`).set('Authorization', `Bearer ${auth.owner}`).send({ tickets: 1 });
    const missingSeats = await request(app).post(`/api/events/${auth.event.id}/add-seats`).set('Authorization', `Bearer ${auth.admin}`).send({ seats: 1 });
    expect(missingBooking.status).toBe(404);
    expect(missingSeats.status).toBe(404);
  });

  it('never oversells when simultaneous requests race for the final seats', async () => {
    const auth = await setupEvent(2);
    const sendBooking = () => request(app).post(`/api/events/${auth.event.id}/book`).set('Authorization', `Bearer ${auth.owner}`).send({ tickets: 2 });
    const responses = await Promise.all([sendBooking(), sendBooking()]);
    const event = await prisma.event.findUniqueOrThrow({ where: { id: auth.event.id } });
    expect(responses.map((response) => response.status).sort()).toEqual([201, 400]);
    expect(event.seatsAvailable).toBe(0);
    expect(await prisma.booking.count({ where: { eventId: auth.event.id } })).toBe(1);
  });

  it('returns booking history, restores seats on owner cancellation, and rejects non-owners and duplicate cancellations', async () => {
    const auth = await setupEvent(4);
    const booked = await request(app).post(`/api/events/${auth.event.id}/book`).set('Authorization', `Bearer ${auth.owner}`).send({ tickets: 2 });
    const bookingId = booked.body.data.id;
    const denied = await request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', `Bearer ${auth.other}`);
    expect(denied.status).toBe(403);
    const mine = await request(app).get('/api/bookings/me').set('Authorization', `Bearer ${auth.owner}`);
    expect(mine.body.data[0].event.name).toBe('Future Lights');
    const cancelled = await request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', `Bearer ${auth.owner}`);
    const duplicate = await request(app).post(`/api/bookings/${bookingId}/cancel`).set('Authorization', `Bearer ${auth.owner}`);
    expect(cancelled.body.data.status).toBe('CANCELLED');
    expect(duplicate.status).toBe(400);
    expect((await prisma.event.findUniqueOrThrow({ where: { id: auth.event.id } })).seatsAvailable).toBe(4);
  });

  it('restricts seat additions to admins and requires a positive whole number', async () => {
    const auth = await setupEvent(1);
    const denied = await request(app).post(`/api/events/${auth.event.id}/add-seats`).set('Authorization', `Bearer ${auth.owner}`).send({ seats: 10 });
    const invalid = await request(app).post(`/api/events/${auth.event.id}/add-seats`).set('Authorization', `Bearer ${auth.admin}`).send({ seats: 0 });
    const added = await request(app).post(`/api/events/${auth.event.id}/add-seats`).set('Authorization', `Bearer ${auth.admin}`).send({ seats: 10 });
    expect(denied.status).toBe(403);
    expect(invalid.status).toBe(400);
    expect(added.body.data.seatsAvailable).toBe(11);
  });

  it('rejects cancellation after the event begins and reports missing bookings', async () => {
    const auth = await setupEvent(1);
    const booking = await prisma.booking.create({ data: { userId: auth.ownerId, eventId: auth.event.id, tickets: 1, totalPrice: '32.50' } });
    await prisma.event.update({ where: { id: auth.event.id }, data: { dateTime: new Date(Date.now() - 1000) } });
    const past = await request(app).post(`/api/bookings/${booking.id}/cancel`).set('Authorization', `Bearer ${auth.owner}`);
    const missing = await request(app).post('/api/bookings/00000000-0000-4000-8000-000000000001/cancel').set('Authorization', `Bearer ${auth.owner}`);
    expect(past.status).toBe(400);
    expect(missing.status).toBe(404);
  });
});
