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
