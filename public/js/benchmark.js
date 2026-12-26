let chart = null;

export function renderBenchmark(benchmarks = []) {
  const ctx = document.getElementById("benchChart");
  if (!ctx || typeof Chart === "undefined") return;
  const labels = benchmarks.map((b) => b.mode);
  if (chart) chart.destroy();
  chart = new Chart(ctx, {
    type: "bar",
    data: {
      labels,
      datasets: [
        { label: "Dijkstra Nodes", data: benchmarks.map((b) => b.dijkstra?.visitedNodes ?? 0), backgroundColor: "#f59e0b" },
        { label: "A* Nodes", data: benchmarks.map((b) => b.astar?.visitedNodes ?? 0), backgroundColor: "#06b6d4" }
      ]
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: "#cbd5e1" } } }
    }
  });
}
