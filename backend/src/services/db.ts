import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

export type Db = PrismaClient;

export function createDb(url: string, poolMax = 10): Db {
  const adapter = new PrismaPg({ connectionString: url, statement_timeout: 10_000, max: poolMax, idleTimeoutMillis: 30_000, connectionTimeoutMillis: 5_000 });
  return new PrismaClient({ adapter });
}

export { Prisma } from '../generated/prisma/client.ts';
export type * from '../generated/prisma/client.ts';
