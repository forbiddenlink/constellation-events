import type { Pool } from "pg";
import { createAuthPool } from "@/lib/auth-pool";

let pool: Pool | null = null;

/**
 * One Postgres pool per server instance, shared by better-auth, the
 * marketplace store and the write rate limiter so a serverless instance
 * holds one set of connections instead of one per feature.
 */
export function getDbPool(): Pool {
  pool ??= createAuthPool();
  return pool;
}

/** Listings and write limits live in Postgres only when a database is configured. */
export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}
