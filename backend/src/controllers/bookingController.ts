import type { RequestHandler } from 'express';
import { UnauthorizedError } from '../errors/AppError';
import { BookingService } from '../services/BookingService';
import { bookingParams, seatsSchema, ticketsSchema } from '../validation/bookings';
import { eventIdParams } from '../validation/common';

const currentUserId = (request: Express.Request) => {
  if (!request.user) throw new UnauthorizedError();
  return request.user.id;
};

export const createBookingController = (service: BookingService) => ({
  book: (async (request, response) => {
    const { id } = eventIdParams.parse(request.params);
    const { tickets } = ticketsSchema.parse(request.body);
    response.status(201).json({ success: true, data: await service.book(currentUserId(request), id, tickets) });
  }) as RequestHandler,
  addSeats: (async (request, response) => {
    const { id } = eventIdParams.parse(request.params);
    const { seats } = seatsSchema.parse(request.body);
    response.json({ success: true, data: await service.addSeats(id, seats) });
  }) as RequestHandler,
  mine: (async (request, response) => response.json({ success: true, data: await service.listMine(currentUserId(request)) })) as RequestHandler,
  cancel: (async (request, response) => {
    const { id } = bookingParams.parse(request.params);
    response.json({ success: true, data: await service.cancel(currentUserId(request), id) });
  }) as RequestHandler
});
