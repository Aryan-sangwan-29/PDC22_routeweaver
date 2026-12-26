let map = null;
let layerGroup = null;

export function initMap() {
  if (map) return;
  map = L.map("map").setView([28.68, 77.05], 10);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "&copy; OpenStreetMap"
  }).addTo(map);
  layerGroup = L.layerGroup().addTo(map);
}

export function drawRouteOnMap(stops = []) {
  initMap();
  layerGroup.clearLayers();
  if (!stops.length) return;
  const coords = stops.map((s) => [s.lat, s.lng]);
  L.polyline(coords, { color: "#10b981", weight: 4 }).addTo(layerGroup);
  stops.forEach((s) => {
    L.circleMarker([s.lat, s.lng], { radius: 6, color: "#f59e0b", fillOpacity: 0.9 })
      .bindPopup(`${s.name} (${s.mode})`)
      .addTo(layerGroup);
  });
  map.fitBounds(coords, { padding: [24, 24] });
}
