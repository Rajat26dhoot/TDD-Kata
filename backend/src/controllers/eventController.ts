import type { RequestHandler } from 'express';
import { createEventSchema, searchEventsSchema, updateEventSchema } from '../validation/events';
import { eventIdParams } from '../validation/common';
import { EventService } from '../services/EventService';

export const createEventController = (service: EventService) => ({
  list: (async (_request, response) => response.json({ success: true, data: await service.list() })) as RequestHandler,
  search: (async (request, response) => {
    const query = searchEventsSchema.parse(request.query);
    response.json({ success: true, data: await service.search(query) });
  }) as RequestHandler,
  create: (async (request, response) => {
    const input = createEventSchema.parse(request.body);
    response.status(201).json({ success: true, data: await service.create(input) });
  }) as RequestHandler,
  update: (async (request, response) => {
    const { id } = eventIdParams.parse(request.params);
    const input = updateEventSchema.parse(request.body);
    response.json({ success: true, data: await service.update(id, input) });
  }) as RequestHandler,
  cancellationSummary: (async (request, response) => {
    const { id } = eventIdParams.parse(request.params);
    response.json({ success: true, data: await service.cancellationSummary(id) });
  }) as RequestHandler,
  delete: (async (request, response) => {
    const { id } = eventIdParams.parse(request.params);
    response.json({ success: true, data: await service.delete(id) });
  }) as RequestHandler
});
