import request from 'supertest';
import bcrypt from 'bcryptjs';
import { createApp } from '../src/app';
import { prisma } from '../src/lib/prisma';
import { signToken } from '../src/middleware/authenticate';

const app = createApp();

describe('authentication API', () => {
  it('registers a user and returns a token without exposing the password hash', async () => {
    const response = await request(app).post('/api/auth/register').send({ name: 'Avery Park', email: 'AVERY@example.com', password: 'safe-pass-123' });
    expect(response.status).toBe(201);
    expect(response.body.data.user).toMatchObject({ name: 'Avery Park', email: 'avery@example.com', role: 'USER' });
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.body.data.token).toEqual(expect.any(String));
  });

  it('rejects duplicate emails with a conflict response', async () => {
    const user = await prisma.user.create({ data: { name: 'Avery', email: 'avery@example.com', passwordHash: 'hash' } });
    const response = await request(app).post('/api/auth/register').send({ name: 'Another Avery', email: user.email, password: 'safe-pass-123' });
    expect(response.status).toBe(409);
    expect(response.body.error.code).toBe('CONFLICT');
  });

  it('rejects invalid credentials and malformed registration data', async () => {
    await prisma.user.create({ data: { name: 'Avery', email: 'avery@example.com', passwordHash: await bcrypt.hash('right-password', 4) } });
    const badLogin = await request(app).post('/api/auth/login').send({ email: 'avery@example.com', password: 'wrong-password' });
    const badRegistration = await request(app).post('/api/auth/register').send({ name: '', email: 'bad', password: 'short' });
    expect(badLogin.status).toBe(401);
    expect(badRegistration.status).toBe(400);
    expect(badRegistration.body.error.code).toBe('BAD_REQUEST');
    const missingUser = await request(app).post('/api/auth/login').send({ email: 'missing@example.com', password: 'right-password' });
    expect(missingUser.status).toBe(401);
  });

  it('does not allow a public registration to assign the admin role', async () => {
    const response = await request(app).post('/api/auth/register').send({ name: 'Not admin', email: 'public@example.com', password: 'safe-pass-123', role: 'ADMIN' });
    expect(response.status).toBe(201);
    expect(response.body.data.user.role).toBe('USER');
  });

  it('rejects missing and invalid bearer tokens for protected routes', async () => {
    const noToken = await request(app).get('/api/events');
    const badToken = await request(app).get('/api/events').set('Authorization', 'Bearer invalid');
    expect(noToken.status).toBe(401);
    expect(badToken.status).toBe(401);
  });
});
