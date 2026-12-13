import bcrypt from 'bcryptjs';
import { Prisma, type PrismaClient } from '@prisma/client';
import { ConflictError, UnauthorizedError } from '../errors/AppError';
import { signToken } from '../middleware/authenticate';
import { UserRepository } from '../repositories/UserRepository';

const publicUser = (user: { id: string; name: string; email: string; role: string; createdAt: Date }) => ({
  id: user.id, name: user.name, email: user.email, role: user.role, createdAt: user.createdAt
});

export class AuthService {
  private readonly users: UserRepository;
  constructor(db: PrismaClient) { this.users = new UserRepository(db); }

  async register(input: { name: string; email: string; password: string }) {
    const passwordHash = await bcrypt.hash(input.password, 12);
    try {
      const user = await this.users.create({ name: input.name, email: input.email, passwordHash });
      return { user: publicUser(user), token: signToken(user) };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictError('An account with this email already exists');
      }
      throw error;
    }
  }

  async login(email: string, password: string) {
    const user = await this.users.findByEmail(email);
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      throw new UnauthorizedError('Invalid email or password');
    }
    return { user: publicUser(user), token: signToken(user) };
  }
}
