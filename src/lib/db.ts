import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

/**
 * Prisma Postgres allows only 45 direct connections, and every Vercel instance
 * opens its own. The app goes through the pooled host instead; migrations keep
 * using DATABASE_URL as it is (the direct host).
 */
export function appDatabaseUrl(url: string): string {
  return url.replace("@db.prisma.io", "@pooled.db.prisma.io");
}

function createPrismaClient() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set");
  const pool = new Pool({ connectionString: appDatabaseUrl(url), max: 5, idleTimeoutMillis: 5000 });
  pool.on("error", (e) => console.error("Idle database connection failed", e));
  // Closes idle connections before Vercel suspends the instance, so they don't leak.
  if (process.env.VERCEL) attachDatabasePool(pool);
  return new PrismaClient({ adapter: new PrismaPg(pool) });
}

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

function client(): PrismaClient {
  if (!globalForPrisma.prisma) globalForPrisma.prisma = createPrismaClient();
  return globalForPrisma.prisma;
}

// Created on first use, not at import, so `next build` works without a database
// (Next imports server modules while collecting page data).
export const prisma = new Proxy({} as PrismaClient, {
  get(_, prop) {
    const c = client();
    const v = Reflect.get(c, prop, c);
    return typeof v === "function" ? v.bind(c) : v;
  },
});
