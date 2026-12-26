import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { buildIndiaRoutes } from "../engine/indiaPlanner.js";
import { createUser, findUserByEmail, getHealthStatus, listSavedRoutes, saveRoute } from "../db/store.js";

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET || "routeweaver-dev-secret-change-me";

function authRequired(req, res, next) {
  const header = req.headers.authorization || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ error: "Login required" });
  try {
    req.user = jwt.verify(token, JWT_SECRET);
    return next();
  } catch {
    return res.status(401).json({ error: "Invalid or expired session" });
  }
}

router.get("/health", async (_req, res) => {
  res.json(await getHealthStatus());
});

router.get("/geocode", async (req, res) => {
  const q = String(req.query.q || "").trim();
  if (q.length < 2) return res.json({ results: [] });

  try {
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=in&limit=6&addressdetails=1&q=${encodeURIComponent(q)}`;
    const response = await fetch(url, { headers: { "User-Agent": "PDC22_RouteWeaver/3.0" } });
    const data = await response.json();
    const results = (Array.isArray(data) ? data : []).map((item) => ({
      name: item.display_name,
      shortName: item.name || item.display_name.split(",")[0],
      lat: Number(item.lat),
      lng: Number(item.lon)
    }));
    res.json({ results });
  } catch (err) {
    res.status(502).json({ error: "Location search failed", detail: err.message });
  }
});

router.get("/reverse-geocode", async (req, res) => {
  const lat = Number(req.query.lat);
  const lng = Number(req.query.lng);
  if (Number.isNaN(lat) || Number.isNaN(lng)) return res.status(400).json({ error: "Invalid coordinates" });

  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`;
    const response = await fetch(url, { headers: { "User-Agent": "PDC22_RouteWeaver/3.0" } });
    const data = await response.json();
    const shortName = data?.name || data?.address?.city || data?.address?.town || data?.address?.village || `${lat.toFixed(3)}, ${lng.toFixed(3)}`;
    res.json({ name: data?.display_name || shortName, shortName, lat, lng });
  } catch {
    res.json({ name: `${lat.toFixed(3)}, ${lng.toFixed(3)}`, shortName: `${lat.toFixed(3)}, ${lng.toFixed(3)}`, lat, lng });
  }
});

router.post("/route", async (req, res) => {
  const { origin, via, destination } = req.body || {};
  if (!origin?.lat || !destination?.lat) {
    return res.status(400).json({ error: "Select or pin both Origin and Destination in India." });
  }
  const result = await buildIndiaRoutes(origin, destination, via?.lat ? via : null);
  res.json(result);
});

router.post("/auth/register", async (req, res) => {
  const { name, email, password } = req.body || {};
  if (!name || !email || !password || password.length < 6) {
    return res.status(400).json({ error: "Name, email, and password (6+ chars) required." });
  }
  try {
    const password_hash = await bcrypt.hash(password, 10);
    const user = await createUser({ name: name.trim(), email: email.trim().toLowerCase(), password_hash });
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email }, JWT_SECRET, { expiresIn: "7d" });
    res.status(201).json({ user, token });
  } catch (err) {
    res.status(409).json({ error: err.message });
  }
});

router.post("/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) return res.status(400).json({ error: "Email and password required." });
  const user = await findUserByEmail(email.trim().toLowerCase());
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ error: "Invalid email or password." });
  }
  const safeUser = { id: user.id, name: user.name, email: user.email };
  const token = jwt.sign(safeUser, JWT_SECRET, { expiresIn: "7d" });
  res.json({ user: safeUser, token });
});

router.get("/saved-routes", authRequired, async (req, res) => {
  res.json({ routes: await listSavedRoutes(req.user.id) });
});

router.post("/saved-routes", authRequired, async (req, res) => {
  const { label, origin_name, destination_name, mode, total_minutes, total_fare, transfers } = req.body || {};
  const saved = await saveRoute({
    user_id: req.user.id,
    label: label || `${origin_name} -> ${destination_name}`,
    origin_name,
    destination_name,
    mode: mode || "fastest",
    total_minutes: Number(total_minutes || 0),
    total_fare: Number(total_fare || 0),
    transfers: Number(transfers || 0)
  });
  res.status(201).json({ route: saved });
});

export default router;
