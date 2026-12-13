import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import swaggerUi from 'swagger-ui-express';
import { authRouter } from './routes/auth';
import { eventsRouter } from './routes/events';
import { bookingsRouter } from './routes/bookings';
import { healthRouter } from './routes/health';
import { errorHandler } from './middleware/errorHandler';

const openApi = {
  openapi: '3.0.3',
  info: { title: 'Event Ticket Booking API', version: '1.0.0' },
  servers: [{ url: '/api' }],
  components: { securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } } },
  paths: {
    '/health': { get: { summary: 'Health check', responses: { '200': { description: 'Service is healthy' } } } },
    '/auth/register': { post: { summary: 'Register an account', responses: { '201': { description: 'Account created' } } } },
    '/auth/login': { post: { summary: 'Sign in', responses: { '200': { description: 'Signed in' } } } },
    '/events': { get: { summary: 'List upcoming events', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Upcoming events' } } }, post: { summary: 'Create event (admin)', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Event created' } } } },
    '/events/search': { get: { summary: 'Search upcoming events', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Matching events' } } } },
    '/events/{id}': { put: { summary: 'Update event (admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Event updated' } } }, delete: { summary: 'Delete event (admin)', security: [{ bearerAuth: [] }], responses: { '204': { description: 'Event deleted' } } } },
    '/events/{id}/book': { post: { summary: 'Book tickets', security: [{ bearerAuth: [] }], responses: { '201': { description: 'Booking confirmed' } } } },
    '/events/{id}/add-seats': { post: { summary: 'Add seats (admin)', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Seats added' } } } },
    '/bookings/me': { get: { summary: 'List my bookings', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Bookings' } } } },
    '/bookings/{id}/cancel': { post: { summary: 'Cancel a booking', security: [{ bearerAuth: [] }], responses: { '200': { description: 'Booking cancelled' } } } }
  }
};

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: process.env.CLIENT_ORIGIN ?? 'http://localhost:5173' }));
  app.use(express.json());
  app.use('/api', healthRouter);
  app.use('/api/auth', authRouter);
  app.use('/api/events', eventsRouter);
  app.use('/api/bookings', bookingsRouter);
  app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openApi));
  app.use((_request, response) => response.status(404).json({ success: false, error: { code: 'NOT_FOUND', message: 'Route not found' } }));
  app.use(errorHandler);
  return app;
}
