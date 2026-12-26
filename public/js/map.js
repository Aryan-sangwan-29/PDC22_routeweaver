let map = null;
let roadLayer = null;
let pinLayer = null;
let streetTile = null;
let satTile = null;
let isSatellite = false;
let onMapPinCallback = null;

export function initMap(onPin) {
  onMapPinCallback = onPin;
  if (map) {
    setTimeout(() => map.invalidateSize(), 120);
    return;
  }
  map = L.map("map").setView([22.9734, 78.6569], 5);
  streetTile = L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", { attribution: "&copy; OpenStreetMap" });
  satTile = L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", { attribution: "&copy; Esri Satellite" });
  streetTile.addTo(map);

  roadLayer = L.layerGroup().addTo(map);
  pinLayer = L.layerGroup().addTo(map);

  map.on("click", (e) => {
    if (onMapPinCallback) onMapPinCallback({ lat: e.latlng.lat, lng: e.latlng.lng });
  });
}

export function toggleSatellite() {
  if (!map) return false;
  if (!isSatellite) {
    map.removeLayer(streetTile);
    satTile.addTo(map);
    isSatellite = true;
  } else {
    map.removeLayer(satTile);
    streetTile.addTo(map);
    isSatellite = false;
  }
  return isSatellite;
}

export function renderPins({ origin, via, destination }) {
  if (!pinLayer) return;
  pinLayer.clearLayers();
  const points = [
    { pt: origin, label: "From", color: "#06b6d4" },
    { pt: via, label: "Via", color: "#f59e0b" },
    { pt: destination, label: "To", color: "#fb7185" }
  ];
  points.forEach(({ pt, label, color }) => {
    if (!pt?.lat) return;
    L.circleMarker([pt.lat, pt.lng], { radius: 8, color, weight: 3, fillOpacity: 0.9 })
      .bindPopup(`<strong>${label}:</strong> ${pt.shortName || pt.name}`)
      .addTo(pinLayer);
  });
}

export function drawRouteCoords(coords = []) {
  if (!roadLayer || !map) return;
  roadLayer.clearLayers();
  if (!coords.length) return;
  const line = L.polyline(coords, { color: "#06b6d4", weight: 5 }).addTo(roadLayer);
  map.fitBounds(line.getBounds(), { padding: [36, 36] });
}
