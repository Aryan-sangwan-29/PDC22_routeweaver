import { MinHeap } from "./heap.js";
import { haversineKm } from "./haversine.js";

function buildAdj(stops, edges, bidirectional = true) {
  const stopMap = new Map(stops.map((s) => [s.id, s]));
  const adj = new Map(stops.map((s) => [s.id, []]));
  for (const e of edges) {
    if (!stopMap.has(e.from) || !stopMap.has(e.to)) continue;
    adj.get(e.from).push(e);
    if (bidirectional) {
      adj.get(e.to).push({ ...e, from: e.to, to: e.from });
    }
  }
  return { stopMap, adj };
}

function edgeWeight(edge, mode) {
  const transferPenalty = edge.transfer ? 6 : 0;
  if (mode === "cheapest") return edge.fare + (edge.transfer ? 10 : 0);
  if (mode === "transfers") return (edge.transfer ? 100 : 1) + edge.minutes * 0.2;
  return edge.minutes + transferPenalty;
}

export function runSearch(graph, startId, goalId, mode = "fastest", algo = "astar") {
  const t0 = performance.now();
  const { stopMap, adj } = buildAdj(graph.stops, graph.edges);
  const goal = stopMap.get(goalId);
  if (!stopMap.has(startId) || !goal) return null;

  const dist = new Map([[startId, 0]]);
  const prev = new Map();
  const pq = new MinHeap();
  pq.push({ id: startId, priority: 0 });

  let visited = 0;
  const seen = new Set();

  while (pq.size) {
    const curr = pq.pop();
    if (seen.has(curr.id)) continue;
    seen.add(curr.id);
    visited++;

    if (curr.id === goalId) break;

    for (const edge of adj.get(curr.id) || []) {
      const nextCost = (dist.get(curr.id) ?? Infinity) + edgeWeight(edge, mode);
      if (nextCost < (dist.get(edge.to) ?? Infinity)) {
        dist.set(edge.to, nextCost);
        prev.set(edge.to, { from: curr.id, edge });
        const heuristic =
          algo === "astar" && mode === "fastest"
            ? (haversineKm(stopMap.get(edge.to), goal) / 45) * 60
            : 0;
        pq.push({ id: edge.to, priority: nextCost + heuristic });
      }
    }
  }

  if (!dist.has(goalId) && startId !== goalId) return null;

  const legs = [];
  let cursor = goalId;
  while (prev.has(cursor)) {
    const step = prev.get(cursor);
    legs.unshift(step.edge);
    cursor = step.from;
  }

  const totalMinutes = legs.reduce((s, l) => s + l.minutes, 0);
  const totalFare = legs.reduce((s, l) => s + l.fare, 0);
  const transfers = legs.filter((l) => l.transfer).length;

  return {
    mode,
    algo,
    origin: startId,
    destination: goalId,
    totalMinutes,
    totalFare,
    transfers,
    visitedNodes: visited,
    elapsedMs: Number((performance.now() - t0).toFixed(3)),
    legs,
    pathStops: [startId, ...legs.map((l) => l.to)].map((id) => stopMap.get(id))
  };
}

export function planAllRoutes(graph, startId, goalId) {
  const modes = ["fastest", "cheapest", "transfers"];
  const routes = modes
    .map((m) => runSearch(graph, startId, goalId, m, "astar"))
    .filter(Boolean);

  const benchmarks = modes.map((m) => ({
    mode: m,
    dijkstra: runSearch(graph, startId, goalId, m, "dijkstra"),
    astar: runSearch(graph, startId, goalId, m, "astar")
  }));

  return { routes, benchmarks };
}
