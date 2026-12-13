import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { prisma } from '../src/lib/prisma';

async function main() {
  const email = process.env.ADMIN_EMAIL ?? 'admin@gather.local';
  const password = process.env.ADMIN_PASSWORD ?? 'ChangeMe2026!';
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.upsert({ where: { email }, update: { name: 'Gather Admin', passwordHash, role: 'ADMIN' }, create: { name: 'Gather Admin', email, passwordHash, role: 'ADMIN' } });
  const samples = [
    { eventCode: 'EVT-2026-01', name: 'Afterglow Sessions', venue: 'The Garden Room', category: 'concert', dateTime: new Date(Date.now() + 14 * 86400000), ticketPrice: '42.00', seatsAvailable: 120 },
    { eventCode: 'EVT-2026-02', name: 'Ideas in Motion', venue: 'Foundry Hall', category: 'conference', dateTime: new Date(Date.now() + 24 * 86400000), ticketPrice: '85.00', seatsAvailable: 80 },
    { eventCode: 'EVT-2026-03', name: 'Sunday Side by Side', venue: 'Riverside Field', category: 'sports', dateTime: new Date(Date.now() + 31 * 86400000), ticketPrice: '28.00', seatsAvailable: 220 }
  ];
  for (const event of samples) await prisma.event.upsert({ where: { eventCode: event.eventCode }, update: event, create: event });
  console.log(`Seeded admin ${email} and ${samples.length} upcoming events.`);
}

main().catch((error) => { console.error(error); process.exitCode = 1; }).finally(() => prisma.$disconnect());
