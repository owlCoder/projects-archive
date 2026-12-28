import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@prisma/client';

const connectionString = process.env.DATABASE_URL;
if (!connectionString) throw new Error('DATABASE_URL is required.');

function envInt(name: string, fallback: number, minimum: number, maximum: number) {
  const raw = process.env[name];
  if (raw === undefined || raw === '') return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}.`);
  }
  return value;
}

// Aiven Free exposes only a small number of PostgreSQL connections and does not
// provide PgBouncer. One connection per warm serverless instance is therefore a
// deliberately conservative default. It can be raised for larger database plans.
const adapter = new PrismaPg({
  connectionString,
  max: envInt('DB_POOL_MAX', 1, 1, 20),
  connectionTimeoutMillis: envInt('DB_CONNECT_TIMEOUT_MS', 5_000, 1_000, 30_000),
  idleTimeoutMillis: envInt('DB_IDLE_TIMEOUT_MS', 5_000, 1_000, 60_000),
  allowExitOnIdle: true,
});

const globalForPrisma = globalThis as typeof globalThis & { __quickQuizPrisma?: PrismaClient };
export const prisma = globalForPrisma.__quickQuizPrisma ?? new PrismaClient({ adapter });
globalForPrisma.__quickQuizPrisma = prisma;
