import { Router } from 'express';
import { asyncHandler } from '../middleware/asyncHandler';
import { authenticate } from '../middleware/authenticate';
import { createBookingController } from '../controllers/bookingController';
import { BookingService } from '../services/BookingService';
import { prisma } from '../lib/prisma';

export const bookingsRouter = Router();
const controller = createBookingController(new BookingService(prisma));
bookingsRouter.use(authenticate);
bookingsRouter.get('/me', asyncHandler(controller.mine));
bookingsRouter.post('/:id/cancel', asyncHandler(controller.cancel));
