import { drawRouteOnMap, initMap } from "./map.js";
import { renderBenchmark } from "./benchmark.js";

let selectedOrigin = null;
let selectedDest = null;
let authMode = "login";
let token = localStorage.getItem("rw_token") || "";
let currentUser = JSON.parse(localStorage.getItem("rw_user") || "null");

const originInput = document.getElementById("originInput");
const destInput = document.getElementById("destInput");
const originSugg = document.getElementById("originSugg");
const destSugg = document.getElementById("destSugg");
const routesList = document.getElementById("routesList");
const savedList = document.getElementById("savedList");
const distanceTag = document.getElementById("distanceTag");
const searchError = document.getElementById("searchError");

initMap();

function syncAuthUI() {
  const loggedIn = Boolean(token && currentUser);
  document.getElementById("authOpenBtn").hidden = loggedIn;
  document.getElementById("logoutBtn").hidden = !loggedIn;
  const label = document.getElementById("userLabel");
  label.hidden = !loggedIn;
  if (loggedIn) label.textContent = currentUser.name;
}

function attachAutocomplete(inputEl, listEl, onSelect) {
  let timer = null;
  inputEl.addEventListener("input", () => {
    clearTimeout(timer);
    onSelect(null);
    const q = inputEl.value.trim();
    if (q.length < 2) {
      listEl.hidden = true;
      return;
    }
    timer = setTimeout(async () => {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(q)}`);
      const data = await res.json();
      const items = data.results || [];
      if (!items.length) {
        listEl.hidden = true;
        return;
      }
      listEl.innerHTML = items.map((it, i) => `<li data-idx="${i}">${it.name}</li>`).join("");
      listEl.hidden = false;
      listEl.querySelectorAll("li").forEach((li) => {
        li.addEventListener("click", () => {
          const picked = items[Number(li.dataset.idx)];
          inputEl.value = picked.shortName;
          listEl.hidden = true;
          onSelect(picked);
        });
      });
    }, 280);
  });
}

attachAutocomplete(originInput, originSugg, (val) => { selectedOrigin = val; });
attachAutocomplete(destInput, destSugg, (val) => { selectedDest = val; });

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
  if (!token) {
    savedList.innerHTML = `<li class="muted">Login karke apne saved routes dekho aur manage karo.</li>`;
    return;
  }
  const res = await fetch("/api/saved-routes", { headers: { Authorization: `Bearer ${token}` } });
  if (res.status === 401) {
    savedList.innerHTML = `<li class="muted">Session expired. Please login again.</li>`;
    return;
  }
  const data = await res.json();
  savedList.innerHTML = (data.routes || []).length
    ? data.routes
        .map((r) => `<li><span><strong>${r.label}</strong> (${r.mode})</span><span>${r.total_minutes} min · ₹${r.total_fare}</span></li>`)
        .join("")
    : `<li class="muted">Abhi koi saved route nahi hai.</li>`;
}

document.getElementById("planBtn").addEventListener("click", async () => {
  searchError.hidden = true;
  if (!selectedOrigin || !selectedDest) {
    searchError.textContent = "Please type and pick both Origin and Destination from the India suggestions.";
    searchError.hidden = false;
    return;
  }
  const res = await fetch("/api/route", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ origin: selectedOrigin, destination: selectedDest })
  });
  const data = await res.json();
  if (!res.ok) {
    searchError.textContent = data.error || "Unable to fetch routes.";
    searchError.hidden = false;
    return;
  }

  distanceTag.textContent = `~${data.distanceKm} km aerial distance`;
  routesList.innerHTML = data.routes
    .map(
      (r, idx) => `
      <article class="route-col ${r.mode}">
        <div class="route-head">
          <span class="route-mode">${r.mode}</span>
          <span class="muted">${r.elapsedMs}ms</span>
        </div>
        <div class="route-stats">
          <span><strong>${r.totalMinutes}</strong> min</span>
          <span><strong>₹${r.totalFare}</strong></span>
          <span><strong>${r.transfers}</strong> transfers</span>
        </div>
        <ul class="leg-list">
          ${r.legs
            .map(
              (l) => `
              <li class="leg-item">
                <strong>${l.mode.toUpperCase()}: ${l.service}</strong>
                <div>${l.instruction}</div>
                <div class="leg-meta">Board: ${l.board} → Alight: ${l.alight} · ${l.minutes}m · ₹${l.fare}${l.walkMin ? ` · Walk ${l.walkMin}m` : ""}</div>
              </li>`
            )
            .join("")}
        </ul>
        <button class="btn btn-outline" data-save="${idx}" type="button">Save Route</button>
      </article>`
    )
    .join("");

  routesList.querySelectorAll("[data-save]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      if (!token) {
        document.getElementById("authModal").hidden = false;
        return;
      }
      const r = data.routes[Number(btn.dataset.save)];
      await fetch("/api/saved-routes", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
        body: JSON.stringify({
          label: `${selectedOrigin.shortName} → ${selectedDest.shortName}`,
          origin_name: selectedOrigin.shortName,
          destination_name: selectedDest.shortName,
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
});

const authModal = document.getElementById("authModal");
document.getElementById("authOpenBtn").addEventListener("click", () => { authModal.hidden = false; });
document.getElementById("authCloseBtn").addEventListener("click", () => { authModal.hidden = true; });
document.getElementById("authToggleBtn").addEventListener("click", () => {
  authMode = authMode === "login" ? "register" : "login";
  document.getElementById("authTitle").textContent = authMode === "login" ? "Login to RouteWeaver" : "Create Account";
  document.getElementById("authSubmit").textContent = authMode === "login" ? "Login" : "Sign Up";
  document.getElementById("authName").hidden = authMode === "login";
  document.getElementById("authToggleBtn").textContent =
    authMode === "login" ? "New user? Create an account" : "Already have an account? Login";
});

document.getElementById("authForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const errEl = document.getElementById("authError");
  errEl.hidden = true;
  const payload = {
    name: document.getElementById("authName").value,
    email: document.getElementById("authEmail").value,
    password: document.getElementById("authPassword").value
  };
  const res = await fetch(`/api/auth/${authMode}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) {
    errEl.textContent = data.error || "Auth failed";
    errEl.hidden = false;
    return;
  }
  token = data.token;
  currentUser = data.user;
  localStorage.setItem("rw_token", token);
  localStorage.setItem("rw_user", JSON.stringify(currentUser));
  authModal.hidden = true;
  syncAuthUI();
  await loadSaved();
});

document.getElementById("logoutBtn").addEventListener("click", () => {
  token = "";
  currentUser = null;
  localStorage.removeItem("rw_token");
  localStorage.removeItem("rw_user");
  syncAuthUI();
  loadSaved();
});

syncAuthUI();
loadHealth();
loadSaved();
