import type { PrismaClient, Prisma } from '@prisma/client';

export class EventRepository {
  constructor(private readonly db: PrismaClient) {}
  listUpcoming(now: Date) { return this.db.event.findMany({ where: { dateTime: { gt: now } }, orderBy: { dateTime: 'asc' } }); }
  search(where: Prisma.EventWhereInput, now: Date) {
    const filters = { ...where, dateTime: { gt: now, ...(where.dateTime as object ?? {}) } };
    return this.db.event.findMany({ where: filters, orderBy: { dateTime: 'asc' } });
  }
  create(data: Prisma.EventCreateInput) { return this.db.event.create({ data }); }
  update(id: string, data: Prisma.EventUpdateInput) { return this.db.event.update({ where: { id }, data }); }
  async cancellationSummary(id: string) {
    const event = await this.db.event.findUnique({ where: { id }, select: { name: true } });
    if (!event) return null;
    const bookings = await this.db.booking.aggregate({
      where: { eventId: id, status: 'CONFIRMED' },
      _count: { _all: true },
      _sum: { totalPrice: true }
    });
    return {
      eventName: event.name,
      bookingCount: bookings._count._all,
      refundTotal: bookings._sum.totalPrice?.toFixed(2) ?? '0.00'
    };
  }
  deleteAndCancelBookings(id: string) {
    return this.db.$transaction(async (tx) => {
      const event = await tx.event.findUnique({ where: { id } });
      if (!event) return null;
      const bookings = await tx.booking.aggregate({
        where: { eventId: id, status: 'CONFIRMED' },
        _count: { _all: true },
        _sum: { totalPrice: true }
      });
      const snapshot = { eventName: event.name, eventVenue: event.venue, eventDateTime: event.dateTime };
      await tx.booking.updateMany({ where: { eventId: id }, data: snapshot });
      await tx.booking.updateMany({
        where: { eventId: id, status: 'CONFIRMED' },
        data: { status: 'CANCELLED' }
      });
      await tx.event.delete({ where: { id } });
      return {
        eventName: event.name,
        bookingCount: bookings._count._all,
        refundTotal: bookings._sum.totalPrice?.toFixed(2) ?? '0.00'
      };
    });
  }
}
