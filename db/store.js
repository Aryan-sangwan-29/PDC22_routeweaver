import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { getPool, hasDatabaseUrl, initDb } from "./pool.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let cachedGraph = null;
const memorySavedRoutes = [];

export async function loadGraph() {
  if (cachedGraph) return cachedGraph;
  const graphPath = path.join(__dirname, "..", "data", "transit_graph.json");
  const raw = await fs.readFile(graphPath, "utf8");
  cachedGraph = JSON.parse(raw);
  return cachedGraph;
}

export async function getHealthStatus() {
  if (!hasDatabaseUrl()) {
    return { ok: true, databaseMode: "memory-json", connected: false };
  }
  try {
    await initDb();
    await getPool().query("SELECT 1");
    return { ok: true, databaseMode: "neon-postgres", connected: true };
  } catch (err) {
    return { ok: true, databaseMode: "memory-fallback", connected: false, error: err.message };
  }
}

export async function listSavedRoutes() {
  const client = getPool();
  if (client) {
    try {
      await initDb();
      const { rows } = await client.query(
        "SELECT * FROM rw_saved_routes ORDER BY id DESC LIMIT 30"
      );
      return rows;
    } catch {
      return memorySavedRoutes;
    }
  }
  return memorySavedRoutes;
}

export async function saveRoute(entry) {
  const client = getPool();
  if (client) {
    try {
      await initDb();
      const { rows } = await client.query(
        `INSERT INTO rw_saved_routes
          (label, origin_id, destination_id, mode, total_minutes, total_fare, transfers)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          entry.label,
          entry.origin_id,
          entry.destination_id,
          entry.mode,
          entry.total_minutes,
          entry.total_fare,
          entry.transfers
        ]
      );
      return rows[0];
    } catch {
      // Fallback below
    }
  }
  const record = { id: Date.now(), created_at: new Date().toISOString(), ...entry };
  memorySavedRoutes.unshift(record);
  return record;
}
