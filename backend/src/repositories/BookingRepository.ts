import type { Prisma, PrismaClient } from '@prisma/client';

type Db = PrismaClient | Prisma.TransactionClient;

export class BookingRepository {
  constructor(private readonly db: Db) {}
  findEvent(id: string) { return this.db.event.findUnique({ where: { id } }); }
  decrementSeats(id: string, tickets: number) {
    return this.db.event.updateMany({ where: { id, seatsAvailable: { gte: tickets } }, data: { seatsAvailable: { decrement: tickets } } });
  }
  incrementSeats(id: string, seats: number) {
    return this.db.event.update({ where: { id }, data: { seatsAvailable: { increment: seats } } });
  }
  createBooking(data: { userId: string; eventId: string; tickets: number; totalPrice: Prisma.Decimal; eventName: string; eventVenue: string; eventDateTime: Date }) {
    return this.db.booking.create({ data });
  }
  findBookingsForUser(userId: string) {
    return this.db.booking.findMany({ where: { userId }, include: { event: true }, orderBy: { bookedAt: 'desc' } });
  }
  findBooking(id: string) { return this.db.booking.findUnique({ where: { id } }); }
  confirmCancellation(id: string) {
    return this.db.booking.updateMany({ where: { id, status: 'CONFIRMED' }, data: { status: 'CANCELLED' } });
  }
}
