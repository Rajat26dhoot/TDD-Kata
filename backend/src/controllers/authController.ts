import type { RequestHandler } from 'express';
import { z } from 'zod';
import { AuthService } from '../services/AuthService';

const registerSchema = z.object({
  name: z.string().trim().min(1).max(100),
  email: z.email().transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(128)
});
const loginSchema = z.object({ email: z.email().transform((value) => value.toLowerCase()), password: z.string().min(1) });

export const createAuthController = (service: AuthService) => ({
  register: (async (request, response) => {
    const input = registerSchema.parse(request.body);
    response.status(201).json({ success: true, data: await service.register(input) });
  }) as RequestHandler,
  login: (async (request, response) => {
    const input = loginSchema.parse(request.body);
    response.json({ success: true, data: await service.login(input.email, input.password) });
  }) as RequestHandler
});
