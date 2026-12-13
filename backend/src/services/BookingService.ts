import { Prisma, type PrismaClient } from '@prisma/client';
import { BadRequestError, ForbiddenError, NotFoundError } from '../errors/AppError';
import { BookingRepository } from '../repositories/BookingRepository';

export class BookingService {
  constructor(private readonly db: PrismaClient, private readonly now: () => Date = () => new Date()) {}

  book(userId: string, eventId: string, tickets: number) {
    return this.db.$transaction(async (tx) => {
      const repo = new BookingRepository(tx);
      const event = await repo.findEvent(eventId);
      if (!event) throw new NotFoundError('Event not found');
      if (event.dateTime <= this.now()) throw new BadRequestError('This event has already started');
      const result = await repo.decrementSeats(eventId, tickets);
      if (result.count === 0) throw new BadRequestError('Not enough seats are available');
      const totalPrice = new Prisma.Decimal(event.ticketPrice).mul(tickets).toDecimalPlaces(2);
      return repo.createBooking({
        userId, eventId, tickets, totalPrice,
        eventName: event.name, eventVenue: event.venue, eventDateTime: event.dateTime
      });
    });
  }

  async addSeats(eventId: string, seats: number) {
    const repo = new BookingRepository(this.db);
    if (!(await repo.findEvent(eventId))) throw new NotFoundError('Event not found');
    return repo.incrementSeats(eventId, seats);
  }

  listMine(userId: string) { return new BookingRepository(this.db).findBookingsForUser(userId); }

  cancel(userId: string, bookingId: string) {
    return this.db.$transaction(async (tx) => {
      const repo = new BookingRepository(tx);
      const booking = await repo.findBooking(bookingId);
      if (!booking) throw new NotFoundError('Booking not found');
      if (booking.userId !== userId) throw new ForbiddenError('Only the booking owner can cancel it');
      if (booking.status === 'CANCELLED') throw new BadRequestError('This booking has already been cancelled');
      if (!booking.eventId) throw new NotFoundError('Event not found');
      const event = await repo.findEvent(booking.eventId);
      if (!event) throw new NotFoundError('Event not found');
      if (event.dateTime <= this.now()) throw new BadRequestError('Bookings cannot be cancelled after the event starts');
      const changed = await repo.confirmCancellation(bookingId);
      if (!changed.count) throw new BadRequestError('This booking has already been cancelled');
      await repo.incrementSeats(booking.eventId, booking.tickets);
      return { ...booking, status: 'CANCELLED' as const };
    });
  }
}
