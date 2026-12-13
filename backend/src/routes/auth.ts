import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { createAuthController } from '../controllers/authController';
import { AuthService } from '../services/AuthService';
import { prisma } from '../lib/prisma';

export const authRouter = Router();
const controller = createAuthController(new AuthService(prisma));
authRouter.post('/register', asyncHandler(controller.register));
authRouter.post('/login', asyncHandler(controller.login));
