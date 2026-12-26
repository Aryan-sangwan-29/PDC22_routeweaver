import { drawRouteOnMap, initMap } from "./map.js";
import { renderBenchmark } from "./benchmark.js";

const originSelect = document.getElementById("originSelect");
const destSelect = document.getElementById("destSelect");
const routesGrid = document.getElementById("routesGrid");
const savedList = document.getElementById("savedList");
const dbBadge = document.getElementById("dbBadge");
const themeBtn = document.getElementById("themeBtn");

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("rw_theme", theme);
  themeBtn.textContent = theme === "dark" ? "Light Mode" : "Dark Mode";
}

themeBtn.addEventListener("click", () => {
  const curr = document.documentElement.getAttribute("data-theme") || "dark";
  applyTheme(curr === "dark" ? "light" : "dark");
});

applyTheme(localStorage.getItem("rw_theme") || "dark");
initMap();

async function loadHealth() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    dbBadge.textContent = `db: ${data.databaseMode}`;
  } catch {
    dbBadge.textContent = "db: offline";
  }
}

async function loadStops() {
  const res = await fetch("/api/stops");
  const data = await res.json();
  const options = data.stops
    .map((s) => `<option value="${s.id}">${s.name} (${s.mode})</option>`)
    .join("");
  originSelect.innerHTML = options;
  destSelect.innerHTML = options;
  if (data.stops.length > 1) destSelect.selectedIndex = 4 < data.stops.length ? 4 : 1;
}

async function loadSaved() {
  const res = await fetch("/api/saved-routes");
  const data = await res.json();
  savedList.innerHTML = (data.routes || []).length
    ? data.routes
        .map((r) => `<li><strong>${r.label}</strong> — ${r.mode} · ${r.total_minutes}m · ₹${r.total_fare}</li>`)
        .join("")
    : "<li class='rw-muted'>No saved routes yet.</li>";
}

function modeBadgeClass(mode) {
  if (mode === "cheapest") return "rw-tag-c2";
  if (mode === "transfers") return "rw-tag-c3";
  return "rw-tag-c1";
}

async function planRoutes() {
  const origin = originSelect.value;
  const destination = destSelect.value;
  const res = await fetch("/api/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ origin, destination })
  });
  const data = await res.json();
  if (!res.ok) {
    routesGrid.innerHTML = `<div class="rw-panel rw-muted">${data.error || "Unable to plan route"}</div>`;
    return;
  }

  routesGrid.innerHTML = data.routes
    .map(
      (r, idx) => `
      <article class="rw-panel">
        <div class="rw-card-top">
          <span class="${modeBadgeClass(r.mode)}">${r.mode}</span>
          <span class="rw-mono rw-muted">${r.elapsedMs}ms</span>
        </div>
        <div class="rw-metrics">
          <span><strong>${r.totalMinutes}</strong> min</span>
          <span><strong>₹${r.totalFare}</strong></span>
          <span><strong>${r.transfers}</strong> transfers</span>
        </div>
        <ul class="rw-legs">
          ${r.legs.map((l) => `<li>${l.from} -> ${l.to} (${l.line})</li>`).join("")}
        </ul>
        <button class="rw-btn rw-btn-sm" data-save="${idx}" type="button">Save Route</button>
      </article>`
    )
    .join("");

  routesGrid.querySelectorAll("[data-save]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const r = data.routes[Number(btn.dataset.save)];
      await fetch("/api/saved-routes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          label: `${r.origin} -> ${r.destination}`,
          origin_id: r.origin,
          destination_id: r.destination,
          mode: r.mode,
          total_minutes: r.totalMinutes,
          total_fare: r.totalFare,
          transfers: r.transfers
        })
      });
      await loadSaved();
    });
  });

  if (data.routes[0]) drawRouteOnMap(data.routes[0].pathStops);
  renderBenchmark(data.benchmarks || []);
}

document.getElementById("planBtn").addEventListener("click", planRoutes);

await loadHealth();
await loadStops();
await loadSaved();
await planRoutes();
