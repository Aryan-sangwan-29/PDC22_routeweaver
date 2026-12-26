let chart = null;

export function renderBenchmark(benchmarks = []) {
  const ctx = document.getElementById("benchChart");
  if (!ctx || typeof Chart === "undefined") return;
  const labels = benchmarks.map((b) => b.mode);
  const dijkstraNodes = benchmarks.map((b) => b.dijkstra?.visitedNodes ?? 0);
  const astarNodes = benchmarks.map((b) => b.astar?.visitedNodes ?? 0);

  if (chart) chart.destroy();
  chart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        { label: "Dijkstra Nodes", data: dijkstraNodes, backgroundColor: "#f59e0b" },
        { label: "A* Nodes", data: astarNodes, backgroundColor: "#10b981" }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: "#98a8a3" } } }
    }
  });
}
