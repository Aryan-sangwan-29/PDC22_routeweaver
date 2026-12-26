# RouteWeaver India (`PDC22_routeweaver`)

## Problem Statement
Across India, daily commuters—students, office-goers, and intercity travelers—often have to combine multiple transport modes (local feeders, buses, metro corridors, and express trains) while also planning intermediate stops (`From -> Via -> To`). Most demo planners are locked to a handful of hardcoded stations, lack map-based pin selection, don't support satellite inspection, and mix up route directions or transfers. At the same time, multi-user applications need account-gated access so individual commuters can save and revisit their planned routes.

## Live Demo
- **Vercel Deployment:** https://pdc-22-routeweaver.vercel.app/

## Solution
RouteWeaver India is a multi-user, India-focused transit planning web application that combines:
- **Auth-Gated Entry:** A landing/gate screen requiring Login or Account Creation before unlocking the full planner.
- **India-Only Autocomplete & Map Pinning:** Manual typing with India-restricted geocoding suggestions (`/api/geocode`), plus reverse geocoding (`/api/reverse-geocode`) when clicking directly on the map to set **From**, **Via**, and **To**.
- **Road Geometry + Multi-Modal Leg Breakdown:** Uses OSRM driving geometry for road distances/polylines and generates step-by-step leg breakdowns (**Fastest**, **Cheapest**, and **Fewest Transfers**) with clear boarding, alighting, and transfer notes *(note: road distances are OSRM-backed, while transit legs are heuristic estimates without live IRCTC/DTC/state GTFS feeds)*.
- **Algorithm Benchmarks & Persistence:** Compares **Dijkstra** vs **A\*** node exploration in Chart.js and persists users/saved routes in **Neon PostgreSQL** (with an in-memory fallback when `DATABASE_URL` is not configured).

## Project Structure
```text
PDC22_routeweaver/
├── api/
│   └── index.js                 # Serverless entry exporting the Express app
├── data/
│   └── transit_graph.json       # Base transit stops and corridor edges
├── db/
│   ├── pool.js                  # PostgreSQL pool & schema initialization (rw_users, rw_saved_routes)
│   ├── schema.sql               # SQL schema reference
│   └── store.js                 # DB + in-memory fallback data layer
├── engine/
│   ├── haversine.js             # Geo distance calculation
│   ├── heap.js                  # Min-Heap priority queue
│   ├── indiaPlanner.js          # OSRM segment fetcher & multi-modal leg builder
│   └── routerEngine.js          # Dijkstra & A* graph search engine
├── public/
│   ├── index.html               # Auth gate + full planner UI
│   ├── css/
│   │   └── styles.css           # Midnight Indigo / Cyan / Amber styling
│   └── js/
│       ├── app.js               # Auth flow, autocomplete, pinning, route saving
│       ├── benchmark.js         # Chart.js Dijkstra vs A* comparison
│       └── map.js               # Leaflet street/satellite map, pins & polylines
├── routes/
│   └── api.js                   # Auth, geocode, route planning & saved-routes endpoints
├── .env.example
├── .gitignore
├── package.json
├── server.js
└── vercel.json
```
## How the Site Works (Login to Full Planner)

1. **Landing & Auth Gate:** Opening the site shows the RouteWeaver India overview alongside **Login / Create Account**. Submitting credentials calls `POST /api/auth/login` or `POST /api/auth/register`, stores the JWT and user profile in `localStorage`, and unlocks the main workspace.
2. **Location Selection (`From -> Via -> To`):** Users can either type any Indian location to fetch suggestions from `/api/geocode` (`countrycodes=in`) or switch the map pin tool (`Pin: From`, `Pin: Via`, `Pin: To`) and click directly on the map to reverse-geocode coordinates.
3. **Map & View Controls:** The large Leaflet map supports toggling between **Street Mode** (OpenStreetMap) and **Satellite Mode** (Esri World Imagery), plus clearing pins.
4. **Route Computation & Comparison:** Clicking **Find Routes** sends `{ origin, via, destination }` to `POST /api/route`, draws the route polyline on the map, renders **Fastest**, **Cheapest**, and **Fewest Transfers** leg cards, and updates the **Dijkstra vs A\*** benchmark chart.
5. **Saving & Session Logout:** Authenticated users can click **Save Route** (`POST /api/saved-routes`) to persist trips under their account (`rw_saved_routes`), view them in **Saved Routes**, or click **Logout** to clear local session state and return to the auth gate.

## Tech Stack & Dependencies

- **Runtime & Backend:** Node.js (ES Modules), Express.js
- **Database:** Neon PostgreSQL (`pg` driver) with in-memory fallback
- **Auth & Security:** `bcryptjs`, `jsonwebtoken`
- **Config & Tooling:** `dotenv`, Git, GitHub, Vercel
- **Routing, Maps & Charts:** OSRM routing API, Nominatim geocoding/reverse-geocoding, Leaflet.js (OpenStreetMap & Esri Satellite tiles), Chart.js
- **`package.json` Dependencies:**
  - `bcryptjs` (`^2.4.3`)
  - `dotenv` (`^16.4.7`)
  - `express` (`^4.21.2`)
  - `jsonwebtoken` (`^9.0.2`)
  - `pg` (`^8.13.1`)

