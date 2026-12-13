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
  delete(id: string) { return this.db.event.delete({ where: { id } }); }
}
