import { Prisma, type PrismaClient } from '@prisma/client';
import { ConflictError, NotFoundError } from '../errors/AppError';
import { EventRepository } from '../repositories/EventRepository';

export type EventInput = {
  eventCode?: string; name?: string; venue?: string; category?: string;
  dateTime?: Date; ticketPrice?: string; seatsAvailable?: number;
};

export class EventService {
  private readonly events: EventRepository;
  constructor(db: PrismaClient, private readonly now: () => Date = () => new Date()) { this.events = new EventRepository(db); }

  list() { return this.events.listUpcoming(this.now()); }

  search(q: { name?: string; venue?: string; category?: string; startDate?: string; endDate?: string; minPrice?: number; maxPrice?: number }) {
    const where: Prisma.EventWhereInput = {};
    if (q.name) where.name = { contains: q.name, mode: 'insensitive' };
    if (q.venue) where.venue = { contains: q.venue, mode: 'insensitive' };
    if (q.category) where.category = { equals: q.category, mode: 'insensitive' };
    if (q.startDate || q.endDate) where.dateTime = {
      ...(q.startDate ? { gte: new Date(q.startDate) } : {}),
      ...(q.endDate ? { lte: new Date(q.endDate) } : {})
    };
    if (q.minPrice !== undefined || q.maxPrice !== undefined) where.ticketPrice = {
      ...(q.minPrice !== undefined ? { gte: q.minPrice } : {}),
      ...(q.maxPrice !== undefined ? { lte: q.maxPrice } : {})
    };
    return this.events.search(where, this.now());
  }

  async create(input: EventInput) {
    try { return await this.events.create(input as Prisma.EventCreateInput); }
    catch (error) { if (this.isUniqueError(error)) throw new ConflictError('Event code is already in use'); throw error; }
  }

  async update(id: string, input: EventInput) {
    try { return await this.events.update(id, input as Prisma.EventUpdateInput); }
    catch (error) {
      if (this.isUniqueError(error)) throw new ConflictError('Event code is already in use');
      if (this.isNotFoundError(error)) throw new NotFoundError('Event not found');
      throw error;
    }
  }

  async delete(id: string) {
    try { return await this.events.delete(id); }
    catch (error) {
      if (this.isNotFoundError(error)) throw new NotFoundError('Event not found');
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2003') {
        throw new ConflictError('An event with bookings cannot be deleted');
      }
      throw error;
    }
  }

  private isUniqueError(error: unknown): boolean { return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002'; }
  private isNotFoundError(error: unknown): boolean { return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025'; }
}
