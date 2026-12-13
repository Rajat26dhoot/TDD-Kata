import { z } from 'zod';

export const createEventSchema = z.object({
  eventCode: z.string().trim().min(1).max(40),
  name: z.string().trim().min(1).max(160),
  venue: z.string().trim().min(1).max(160),
  category: z.string().trim().min(1).max(60),
  dateTime: z.iso.datetime({ offset: true }).transform((value) => new Date(value)),
  ticketPrice: z.coerce.number().positive().finite().transform((value) => value.toFixed(2)),
  seatsAvailable: z.number().int().min(0)
});

export const updateEventSchema = createEventSchema.partial().refine((value) => Object.keys(value).length > 0, 'At least one field is required');

export const searchEventsSchema = z.object({
  name: z.string().trim().optional(),
  venue: z.string().trim().optional(),
  category: z.string().trim().optional(),
  startDate: z.iso.datetime({ offset: true }).optional(),
  endDate: z.iso.datetime({ offset: true }).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional()
}).refine((q) => q.minPrice === undefined || q.maxPrice === undefined || q.minPrice <= q.maxPrice, {
  message: 'minPrice must be less than or equal to maxPrice'
}).refine((q) => q.startDate === undefined || q.endDate === undefined || q.startDate <= q.endDate, {
  message: 'startDate must be before or equal to endDate'
});
