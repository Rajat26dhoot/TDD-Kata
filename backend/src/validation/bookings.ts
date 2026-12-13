import { z } from 'zod';
import { positiveInt, uuidParam } from './common';

export const ticketsSchema = z.object({ tickets: positiveInt });
export const seatsSchema = z.object({ seats: positiveInt });
export const bookingParams = uuidParam;
