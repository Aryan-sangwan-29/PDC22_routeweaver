import { drawRouteCoords, initMap, renderPins, toggleSatellite } from "./map.js";
import { renderBenchmark } from "./benchmark.js";

let points = { origin: null, via: null, destination: null };
let activePinMode = "origin";
let authMode = "login";
let token = localStorage.getItem("rw_token") || "";
let currentUser = JSON.parse(localStorage.getItem("rw_user") || "null");

const authGate = document.getElementById("authGate");
const appShell = document.getElementById("appShell");

function syncGate() {
  const loggedIn = Boolean(token && currentUser);
  authGate.hidden = loggedIn;
  appShell.hidden = !loggedIn;
  if (loggedIn) {
    document.getElementById("userLabel").textContent = currentUser.name;
    initMap(handleMapPin);
    loadHealth();
    loadSaved();
  }
}

async function handleMapPin({ lat, lng }) {
  const res = await fetch(`/api/reverse-geocode?lat=${lat}&lng=${lng}`);
  const place = await res.json();
  points[activePinMode] = place;
  const inputMap = { origin: "originInput", via: "viaInput", destination: "destInput" };
  document.getElementById(inputMap[activePinMode]).value = place.shortName;
  renderPins(points);
}

document.querySelectorAll("[data-pin]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-pin]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activePinMode = btn.dataset.pin;
  });
});

document.getElementById("clearPinsBtn").addEventListener("click", () => {
  points = { origin: null, via: null, destination: null };
  ["originInput", "viaInput", "destInput"].forEach((id) => { document.getElementById(id).value = ""; });
  renderPins(points);
  drawRouteCoords([]);
});

document.getElementById("satBtn").addEventListener("click", (e) => {
  const sat = toggleSatellite();
  e.currentTarget.textContent = sat ? "Street Mode" : "Satellite Mode";
});

function attachAutocomplete(inputId, listId, key) {
  const inputEl = document.getElementById(inputId);
  const listEl = document.getElementById(listId);
  let timer = null;
  inputEl.addEventListener("input", () => {
    clearTimeout(timer);
    points[key] = null;
    const q = inputEl.value.trim();
    if (q.length < 2) { listEl.hidden = true; return; }
    timer = setTimeout(async () => {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      const items = data.results || [];
      if (!items.length) { listEl.hidden = true; return; }
      listEl.innerHTML = items.map((it, i) => `<li data-idx="${i}">${it.name}</li>`).join("");
      listEl.hidden = false;
      listEl.querySelectorAll("li").forEach((li) => {
        li.addEventListener("click", () => {
          const picked = items[Number(li.dataset.idx)];
          inputEl.value = picked.shortName;
          listEl.hidden = true;
          points[key] = picked;
          renderPins(points);
        });
      });
    }, 280);
  });
}

attachAutocomplete("originInput", "originSugg", "origin");
attachAutocomplete("viaInput", "viaSugg", "via");
attachAutocomplete("destInput", "destSugg", "destination");

async function loadHealth() {
  try {
    const res = await fetch("/api/health");
    const data = await res.json();
    document.getElementById("dbStatus").textContent = `db: ${data.databaseMode}`;
  } catch {
    document.getElementById("dbStatus").textContent = "db: offline";
  }
}

async function loadSaved() {
  const savedList = document.getElementById("savedList");
  const res = await fetch("/api/saved-routes", { headers: { Authorization: `Bearer ${token}` } });
  const data = await res.json();
  savedList.innerHTML = (data.routes || []).length
    ? data.routes.map((r) => `<li><span><strong>${r.label}</strong> (${r.mode})</span><span>${r.total_minutes} min · ₹${r.total_fare}</span></li>`).join("")
    : `<li class="muted">No saved routes yet.</li>`;
}

document.getElementById("planBtn").addEventListener("click", async () => {
  const errEl = document.getElementById("searchError");
  errEl.hidden = true;
  if (!points.origin || !points.destination) {
    errEl.textContent = "Pick or pin both From and To on the map.";
    errEl.hidden = false;
    return;
  }
  const res = await fetch("/api/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(points)
  });
  const data = await res.json();
  if (!res.ok) { errEl.textContent = data.error; errEl.hidden = false; return; }

  document.getElementById("distanceTag").textContent = `${data.distanceKm} km road distance`;
  const routesList = document.getElementById("routesList");
  routesList.innerHTML = data.routes.map((r, idx) => `
    <article class="route-col ${r.mode}">
      <div class="route-head"><span class="route-mode">${r.mode}</span><span class="muted">${r.elapsedMs}ms</span></div>
      <div class="route-stats"><span><strong>${r.totalMinutes}</strong> min</span><span><strong>₹${r.totalFare}</strong></span><span><strong>${r.transfers}</strong> transfers</span></div>
      <ul class="leg-list">
        ${r.legs.map((l) => `<li class="leg-item"><strong>${l.service}</strong><div>${l.instruction}</div><div class="leg-meta">${l.board} -> ${l.alight} · ${l.minutes}m · ₹${l.fare}</div></li>`).join("")}
      </ul>
      <button class="btn btn-outline" data-save="${idx}" type="button">Save Route</button>
    </article>`).join("");

  routesList.querySelectorAll("[data-save]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const r = data.routes[Number(btn.dataset.save)];
      const label = points.via
        ? `${points.origin.shortName} -> ${points.via.shortName} -> ${points.destination.shortName}`
        : `${points.origin.shortName} -> ${points.destination.shortName}`;
      await fetch("/api/saved-routes", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          label,
          origin_name: points.origin.shortName,
          destination_name: points.destination.shortName,
          mode: r.mode,
          total_minutes: r.totalMinutes,
          total_fare: r.totalFare,
          transfers: r.transfers
        })
      });
      await loadSaved();
    });
  });

  renderPins(points);
  drawRouteCoords(data.pathCoords || []);
  renderBenchmark(data.benchmarks || []);
});

document.getElementById("gateToggle").addEventListener("click", () => {
  authMode = authMode === "login" ? "register" : "login";
  document.getElementById("gateTitle").textContent = authMode === "login" ? "Login to Continue" : "Create Account";
  document.getElementById("gateSubmit").textContent = authMode === "login" ? "Login" : "Create Account";
  document.getElementById("gateName").hidden = authMode === "login";
  document.getElementById("gateToggle").textContent = authMode === "login" ? "New user? Create an account" : "Already have an account? Login";
});

document.getElementById("gateForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("gateError");
  errEl.hidden = true;
  const res = await fetch(`/api/auth/${authMode}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: document.getElementById("gateName").value,
      email: document.getElementById("gateEmail").value,
      password: document.getElementById("gatePassword").value
    })
  });
  const data = await res.json();
  if (!res.ok) { errEl.textContent = data.error || "Auth failed"; errEl.hidden = false; return; }
  token = data.token;
  currentUser = data.user;
  localStorage.setItem("rw_token", token);
  localStorage.setItem("rw_user", JSON.stringify(currentUser));
  syncGate();
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  token = "";
  currentUser = null;
  localStorage.removeItem("rw_token");
  localStorage.removeItem("rw_user");
  syncGate();
});

syncGate();
