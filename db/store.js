import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { getPool, hasDatabaseUrl, initDb } from "./pool.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let cachedGraph = null;
const memoryUsers = [];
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

export async function findUserByEmail(email) {
  const client = getPool();
  if (client) {
    try {
      await initDb();
      const { rows } = await client.query("SELECT * FROM rw_users WHERE email = $1 LIMIT 1", [email]);
      return rows[0] || null;
    } catch {
      // fallback
    }
  }
  return memoryUsers.find((u) => u.email === email) || null;
}

export async function createUser({ name, email, password_hash }) {
  const client = getPool();
  if (client) {
    try {
      await initDb();
      const { rows } = await client.query(
        "INSERT INTO rw_users (name, email, password_hash) VALUES ($1, $2, $3) RETURNING id, name, email",
        [name, email, password_hash]
      );
      return rows[0];
    } catch (err) {
      if (err.code === "23505") throw new Error("Email already registered");
    }
  }
  if (memoryUsers.some((u) => u.email === email)) throw new Error("Email already registered");
  const user = { id: Date.now(), name, email, password_hash };
  memoryUsers.push(user);
  return { id: user.id, name: user.name, email: user.email };
}

export async function listSavedRoutes(userId) {
  const client = getPool();
  if (client) {
    try {
      await initDb();
      const { rows } = await client.query(
        "SELECT * FROM rw_saved_routes WHERE user_id = $1 ORDER BY id DESC LIMIT 30",
        [userId]
      );
      return rows;
    } catch {
      // fallback
    }
  }
  return memorySavedRoutes.filter((r) => r.user_id === userId);
}

export async function saveRoute(entry) {
  const client = getPool();
  if (client) {
    try {
      await initDb();
      const { rows } = await client.query(
        `INSERT INTO rw_saved_routes
          (user_id, label, origin_name, destination_name, mode, total_minutes, total_fare, transfers)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`,
        [
          entry.user_id,
          entry.label,
          entry.origin_name,
          entry.destination_name,
          entry.mode,
          entry.total_minutes,
          entry.total_fare,
          entry.transfers
        ]
      );
      return rows[0];
    } catch {
      // fallback
    }
  }
  const record = { id: Date.now(), created_at: new Date().toISOString(), ...entry };
  memorySavedRoutes.unshift(record);
  return record;
}
