import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { ForbiddenError, UnauthorizedError } from '../errors/AppError';

type TokenPayload = { sub: string; role: 'USER' | 'ADMIN' };
const secret = () => {
  const value = process.env.JWT_SECRET;
  if (!value) throw new Error('JWT_SECRET must be configured');
  return value;
};

export function signToken(user: { id: string; role: 'USER' | 'ADMIN' }): string {
  return jwt.sign({ role: user.role }, secret(), { subject: user.id, expiresIn: '2h' });
}

export const authenticate: RequestHandler = (request, _response, next) => {
  const header = request.header('authorization');
  if (!header?.startsWith('Bearer ')) return next(new UnauthorizedError());
  try {
    const payload = jwt.verify(header.slice(7), secret()) as TokenPayload;
    if (!payload.sub || !['USER', 'ADMIN'].includes(payload.role)) throw new Error('Invalid token');
    request.user = { id: payload.sub, role: payload.role };
    next();
  } catch {
    next(new UnauthorizedError('Invalid or expired token'));
  }
};

export const requireAdmin: RequestHandler = (request, _response, next) => {
  if (!request.user) return next(new UnauthorizedError());
  if (request.user.role !== 'ADMIN') return next(new ForbiddenError());
  next();
};
