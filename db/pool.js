import pg from "pg";

const { Pool } = pg;
let pool = null;
let dbReady = false;

export function hasDatabaseUrl() {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.trim());
}

export function getPool() {
  if (!hasDatabaseUrl()) return null;
  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 5
    });
  }
  return pool;
}

export async function initDb() {
  const client = getPool();
  if (!client) return false;
  if (dbReady) return true;

  await client.query(`
    CREATE TABLE IF NOT EXISTS rw_saved_routes (
      id SERIAL PRIMARY KEY,
      label TEXT NOT NULL,
      origin_id TEXT NOT NULL,
      destination_id TEXT NOT NULL,
      mode TEXT NOT NULL DEFAULT 'fastest',
      total_minutes INTEGER NOT NULL,
      total_fare INTEGER NOT NULL,
      transfers INTEGER NOT NULL DEFAULT 0,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  dbReady = true;
  return true;
}
