import type { PrismaClient } from '@prisma/client';

export class UserRepository {
  constructor(private readonly db: PrismaClient) {}
  findByEmail(email: string) { return this.db.user.findUnique({ where: { email } }); }
  create(data: { name: string; email: string; passwordHash: string }) {
    return this.db.user.create({ data });
  }
}
