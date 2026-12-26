import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis;
const runtimeUrl = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;

export const prisma =
  globalForPrisma.prisma ||
  new PrismaClient(
    runtimeUrl ? { datasources: { db: { url: runtimeUrl } } } : undefined
  );

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
