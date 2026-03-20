import { PrismaClient } from '@prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import path from 'node:path';

function createAdapter() {
  const raw = (process.env.DATABASE_URL ?? 'file:./prisma/dev.db').replace(/^file:/, '');
  const url = path.isAbsolute(raw) ? raw : path.resolve(raw);
  return new PrismaBetterSqlite3({ url });
}

const globalForPrisma = global as unknown as { prisma: PrismaClient };

if (!globalForPrisma.prisma) {
  globalForPrisma.prisma = new PrismaClient({
    adapter: createAdapter(),
    log: process.env.NODE_ENV === 'development' ? ['error', 'warn'] : ['error'],
  });
}

export const prisma = globalForPrisma.prisma;

// Graceful shutdown
process.on('beforeExit', async () => {
  await prisma.$disconnect();
});
