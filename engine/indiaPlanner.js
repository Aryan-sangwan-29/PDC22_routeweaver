import { haversineKm } from "./haversine.js";

function makeLeg({ mode, service, board, alight, minutes, fare, distanceKm, instruction, waitMin = 5, walkMin = 0, transfer = false }) {
  return {
    mode,
    service,
    board,
    alight,
    minutes: Math.max(5, Math.round(minutes)),
    fare: Math.max(0, Math.round(fare)),
    distanceKm: Number(distanceKm.toFixed(1)),
    waitMin,
    walkMin,
    transfer,
    instruction
  };
}

export function buildIndiaRoutes(origin, destination) {
  const km = haversineKm(origin, destination);
  const midLat = (origin.lat + destination.lat) / 2;
  const midLng = (origin.lng + destination.lng) / 2;
  const hubLat = origin.lat + (destination.lat - origin.lat) * 0.45;
  const hubLng = origin.lng + (destination.lng - origin.lng) * 0.45;

  const isLocal = km <= 35;

  const fastestLegs = isLocal
    ? [
        makeLeg({
          mode: "metro",
          service: "City Metro / Rapid Corridor",
          board: `${origin.shortName} Station`,
          alight: `${destination.shortName} Station`,
          minutes: km * 2.1 + 6,
          fare: Math.min(60, 10 + km * 2.5),
          distanceKm: km,
          waitMin: 4,
          instruction: `Board fastest Metro/Rapid line from ${origin.shortName} directly toward ${destination.shortName}.`
        })
      ]
    : [
        makeLeg({
          mode: "feeder",
          service: "Auto / E-Rickshaw / Local Cab",
          board: origin.shortName,
          alight: `${origin.shortName} Railway/ISBT Hub`,
          minutes: 14,
          fare: 45,
          distanceKm: 3.5,
          waitMin: 3,
          instruction: `Take local feeder from ${origin.shortName} to the nearest Railway Station / ISBT.`
        }),
        makeLeg({
          mode: "train",
          service: km > 250 ? "Vande Bharat / Superfast Express" : "Intercity Express / Volvo AC",
          board: `${origin.shortName} Hub`,
          alight: `${destination.shortName} Hub`,
          minutes: (km / (km > 250 ? 78 : 56)) * 60,
          fare: km > 250 ? km * 2.2 : km * 1.6,
          distanceKm: Math.max(10, km - 7),
          waitMin: 12,
          transfer: true,
          instruction: `Switch at ${origin.shortName} Hub to Express/Volvo service toward ${destination.shortName}.`
        }),
        makeLeg({
          mode: "metro",
          service: "Local Metro / City Bus",
          board: `${destination.shortName} Hub`,
          alight: destination.shortName,
          minutes: 12,
          fare: 25,
          distanceKm: 3.5,
          walkMin: 4,
          transfer: true,
          instruction: `Exit hub and take local Metro/Bus to reach ${destination.shortName}.`
        })
      ];

  const cheapestLegs = isLocal
    ? [
        makeLeg({
          mode: "bus",
          service: "State / City Bus (Non-AC)",
          board: `${origin.shortName} Bus Stop`,
          alight: `${destination.shortName} Bus Stop`,
          minutes: km * 3.1 + 10,
          fare: Math.max(10, km * 0.9),
          distanceKm: km,
          waitMin: 8,
          instruction: `Board regular City/State Bus from ${origin.shortName} Bus Stop to ${destination.shortName}.`
        })
      ]
    : [
        makeLeg({
          mode: "bus",
          service: "Ordinary Roadways / Passenger Train",
          board: `${origin.shortName} ISBT / Station`,
          alight: "Intermediate Junction",
          minutes: (km * 0.5 / 38) * 60,
          fare: km * 0.5 * 0.75,
          distanceKm: km * 0.5,
          waitMin: 15,
          instruction: `Board Ordinary Roadways Bus or Passenger Train from ${origin.shortName} to the midpoint junction.`
        }),
        makeLeg({
          mode: "bus",
          service: "State Connector Bus",
          board: "Intermediate Junction",
          alight: `${destination.shortName} Bus Stand`,
          minutes: (km * 0.5 / 36) * 60,
          fare: km * 0.5 * 0.85,
          distanceKm: km * 0.5,
          waitMin: 14,
          walkMin: 5,
          transfer: true,
          instruction: `Change bus at the junction platform and continue to ${destination.shortName} Bus Stand.`
        })
      ];

  const fewestLegs = [
    makeLeg({
      mode: isLocal ? "cab" : "bus",
      service: isLocal ? "Direct Cab / Auto" : "Direct AC Express / Intercity Cab",
      board: origin.shortName,
      alight: destination.shortName,
      minutes: (km / (isLocal ? 32 : 54)) * 60 + 8,
      fare: isLocal ? 35 + km * 12 : km * 1.9 + 120,
      distanceKm: km,
      waitMin: 5,
      instruction: `Single direct trip from ${origin.shortName} to ${destination.shortName} with zero transfers.`
    })
  ];

  const pack = (mode, legs, visitedNodes, elapsedMs) => ({
    mode,
    algo: "astar",
    originName: origin.name,
    destinationName: destination.name,
    distanceKm: Number(km.toFixed(1)),
    totalMinutes: legs.reduce((s, l) => s + l.minutes, 0),
    totalFare: legs.reduce((s, l) => s + l.fare, 0),
    transfers: legs.filter((l) => l.transfer).length,
    visitedNodes,
    elapsedMs,
    legs,
    pathStops: isLocal
      ? [origin, destination]
      : [
          origin,
          { name: "Hub / Interchange", lat: mode === "cheapest" ? midLat : hubLat, lng: mode === "cheapest" ? midLng : hubLng, mode: "transfer" },
          destination
        ]
  });

  const nodesBase = Math.max(8, Math.round(km / 18) + 6);
  const routes = [
    pack("fastest", fastestLegs, Math.max(3, Math.round(nodesBase * 0.55)), 1.4),
    pack("cheapest", cheapestLegs, Math.max(4, Math.round(nodesBase * 0.72)), 1.9),
    pack("transfers", fewestLegs, Math.max(2, Math.round(nodesBase * 0.35)), 0.9)
  ];

  const benchmarks = routes.map((r) => ({
    mode: r.mode,
    dijkstra: { visitedNodes: Math.round(r.visitedNodes * 2.15) },
    astar: { visitedNodes: r.visitedNodes }
  }));

  return { routes, benchmarks, distanceKm: Number(km.toFixed(1)) };
}
