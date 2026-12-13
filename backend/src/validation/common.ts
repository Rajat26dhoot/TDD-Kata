import { z } from 'zod';

export const uuidParam = z.object({ id: z.string().uuid() });
export const positiveInt = z.number().int().min(1);
export const eventIdParams = uuidParam;
