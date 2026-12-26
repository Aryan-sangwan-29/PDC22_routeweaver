import { Router } from "express";
import { planAllRoutes } from "../engine/routerEngine.js";
import { getHealthStatus, listSavedRoutes, loadGraph, saveRoute } from "../db/store.js";

const router = Router();

router.get("/health", async (_req, res) => {
  const status = await getHealthStatus();
  res.json(status);
});

router.get("/stops", async (_req, res) => {
  const graph = await loadGraph();
  res.json({ stops: graph.stops, edgesCount: graph.edges.length });
});

router.post("/route", async (req, res) => {
  const { origin, destination } = req.body || {};
  if (!origin || !destination) {
    return res.status(400).json({ error: "origin and destination are required" });
  }
  if (origin === destination) {
    return res.status(400).json({ error: "origin and destination must be different" });
  }
  const graph = await loadGraph();
  const result = planAllRoutes(graph, origin, destination);
  if (!result.routes.length) {
    return res.status(404).json({ error: "No route found between selected stops" });
  }
  res.json(result);
});

router.get("/saved-routes", async (_req, res) => {
  const items = await listSavedRoutes();
  res.json({ routes: items });
});

router.post("/saved-routes", async (req, res) => {
  const { label, origin_id, destination_id, mode, total_minutes, total_fare, transfers } = req.body || {};
  if (!origin_id || !destination_id) {
    return res.status(400).json({ error: "origin_id and destination_id are required" });
  }
  const saved = await saveRoute({
    label: label || `${origin_id} -> ${destination_id}`,
    origin_id,
    destination_id,
    mode: mode || "fastest",
    total_minutes: Number(total_minutes || 0),
    total_fare: Number(total_fare || 0),
    transfers: Number(transfers || 0)
  });
  res.status(201).json({ route: saved });
});

export default router;
