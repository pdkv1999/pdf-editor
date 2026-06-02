import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // Demo user
  const password = await bcrypt.hash('password123', 12);
  const demo = await prisma.user.upsert({
    where: { email: 'demo@example.com' },
    update: {},
    create: {
      email: 'demo@example.com',
      name: 'Demo User',
      password,
    },
  });

  // Team member
  const alice = await prisma.user.upsert({
    where: { email: 'alice@example.com' },
    update: {},
    create: {
      email: 'alice@example.com',
      name: 'Alice Chen',
      password,
    },
  });

  console.log(`Seeded users: ${demo.email}, ${alice.email}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
