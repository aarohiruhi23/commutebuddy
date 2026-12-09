/**
 * CommuteBuddy Smart Routing Engine (Phase 2)
 * ---------------------------------------------------------------------------
 * Builds a multi-modal transit graph from transitData.json:
 * - Ride edges connect consecutive stops on each route (bidirectional).
 * - Walking transfer edges connect stops of different routes within 400 m.
 * - Origin/destination access uses stops within 500 m (extending to 1 km if needed).
 * - Supports up to 2 transfers (max 3 transit legs).
 * - Walking speed assumed at 5 km/h; waiting time estimated as half route frequency.
 *
 * Example unit-test-style call (Salkia to Esplanade):
 *   import transitData from '../data/transitData.json';
 *   import { findJourneys } from './routingEngine';
 *
 *   const journeys = findJourneys({
 *     dataset: transitData,
 *     from: { name: 'Salkia', lat: 22.6032, lng: 88.3471 },
 *     to: { name: 'Esplanade', lat: 22.5649, lng: 88.3519 },
 *     preferences: { sortBy: 'fastest', allowedModes: ['bus', 'train', 'metro'] }
 *   });
 *   // Expected: journeys.length >= 3
 *   // journeys[0].legs includes Bus 56 directly from Salkia School Road to Esplanade Bus Terminus
 *   // Plus multi-modal combinations (e.g. Howrah-Bandel Local + Bus 12C, Bus 30C + Metro Blue Line)
 */

const WALK_SPEED_KMH = 5;
const MAX_TRANSFER_WALK_M = 400;
const PRIMARY_ACCESS_RADIUS_M = 500;
const FALLBACK_ACCESS_RADIUS_M = 1000;
const MAX_TRANSFERS = 2;

export function haversineDistanceM(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000; // meters
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c);
}

export function calcWalkMinutes(distanceM) {
  if (distanceM <= 0) return 0;
  const km = distanceM / 1000;
  return Math.max(1, Math.round((km / WALK_SPEED_KMH) * 60));
}

export function buildTransitGraph(dataset) {
  const stopsById = new Map();
  dataset.stops.forEach((stop) => {
    stopsById.set(stop.id, stop);
  });

  // Map stopId -> list of routes passing through that stop
  const routesAtStop = new Map();
  dataset.stops.forEach((stop) => {
    routesAtStop.set(stop.id, []);
  });

  const routesById = new Map();
  dataset.routes.forEach((route) => {
    routesById.set(route.id, route);
    route.stops.forEach((stopId, idx) => {
      if (routesAtStop.has(stopId)) {
        routesAtStop.get(stopId).push({ route, stopIndex: idx });
      }
    });
  });

  // Precompute walking transfer neighbors within 400 m between stops
  const transferNeighbors = new Map();
  dataset.stops.forEach((stopA) => {
    const neighbors = [];
    dataset.stops.forEach((stopB) => {
      if (stopA.id === stopB.id) return;
      const distM = haversineDistanceM(stopA.lat, stopA.lng, stopB.lat, stopB.lng);
      if (distM <= MAX_TRANSFER_WALK_M) {
        neighbors.push({ stop: stopB, distanceM: distM });
      }
    });
    transferNeighbors.set(stopA.id, neighbors);
  });

  return {
    stops: dataset.stops,
    routes: dataset.routes,
    stopsById,
    routesById,
    routesAtStop,
    transferNeighbors,
  };
}

function findNearestStops(stops, lat, lng, maxRadiusM) {
  return stops
    .map((stop) => ({
      stop,
      distanceM: haversineDistanceM(lat, lng, stop.lat, stop.lng),
    }))
    .filter((entry) => entry.distanceM <= maxRadiusM)
    .sort((a, b) => a.distanceM - b.distanceM);
}

function buildRideLeg(route, startIdx, endIdx, stopsById) {
  const step = endIdx > startIdx ? 1 : -1;
  const orderedStopObjects = [];
  for (let i = startIdx; ; i += step) {
    const s = stopsById.get(route.stops[i]);
    if (s) orderedStopObjects.push(s);
    if (i === endIdx) break;
  }

  let rideDistanceM = 0;
  for (let i = 0; i < orderedStopObjects.length - 1; i += 1) {
    rideDistanceM += haversineDistanceM(
      orderedStopObjects[i].lat,
      orderedStopObjects[i].lng,
      orderedStopObjects[i + 1].lat,
      orderedStopObjects[i + 1].lng
    );
  }

  const travelMin = (rideDistanceM / 1000 / route.avgSpeedKmh) * 60;
  const waitMin = route.frequencyMin / 2;
  const durationMin = Math.max(2, Math.round(travelMin + waitMin));

  const fromStop = orderedStopObjects[0];
  const toStop = orderedStopObjects[orderedStopObjects.length - 1];

  return {
    mode: route.mode,
    routeId: route.id,
    routeName: route.name,
    from: { name: fromStop.name, lat: fromStop.lat, lng: fromStop.lng },
    to: { name: toStop.name, lat: toStop.lat, lng: toStop.lng },
    durationMin,
    distanceM: rideDistanceM,
    stops: orderedStopObjects.map((s) => ({
      id: s.id,
      name: s.name,
      lat: s.lat,
      lng: s.lng,
    })),
    frequencyMin: route.frequencyMin,
    fare: route.fare,
  };
}

function buildWalkLeg(fromPoint, toPoint, distanceM, label = 'Walk') {
  return {
    mode: 'walk',
    routeName: label,
    from: { name: fromPoint.name, lat: fromPoint.lat, lng: fromPoint.lng },
    to: { name: toPoint.name, lat: toPoint.lat, lng: toPoint.lng },
    durationMin: calcWalkMinutes(distanceM),
    distanceM,
    stops: [
      { name: fromPoint.name, lat: fromPoint.lat, lng: fromPoint.lng },
      { name: toPoint.name, lat: toPoint.lat, lng: toPoint.lng },
    ],
    frequencyMin: 0,
    fare: 0,
  };
}

function findAccessStopsWithFallback(stops, point) {
  let entries = findNearestStops(stops, point.lat, point.lng, PRIMARY_ACCESS_RADIUS_M);
  let usedExtendedRadius = false;
  if (entries.length === 0) {
    entries = findNearestStops(stops, point.lat, point.lng, FALLBACK_ACCESS_RADIUS_M);
    usedExtendedRadius = entries.length > 0;
  }
  return { entries: entries.slice(0, 6), usedExtendedRadius };
}

/**
 * Generates candidate journeys using BFS over transit routes up to MAX_TRANSFERS (2).
 */
export function findJourneys({ dataset, from, to, departAt = null, preferences = {} }) {
  if (!from || !to || from.lat == null || from.lng == null || to.lat == null || to.lng == null) {
    return [];
  }

  const allowedModes = new Set(
    (preferences.allowedModes && preferences.allowedModes.length > 0
      ? preferences.allowedModes
      : ['bus', 'train', 'metro']
    ).map((m) => m.toLowerCase())
  );

  const sortBy = preferences.sortBy || 'fastest';
  const graph = buildTransitGraph(dataset);

  const originAccess = findAccessStopsWithFallback(graph.stops, from);
  const destAccess = findAccessStopsWithFallback(graph.stops, to);

  if (originAccess.entries.length === 0 || destAccess.entries.length === 0) {
    return [];
  }

  // Also allow a pure-walk journey if origin & destination are within 1000 m
  const directDistanceM = haversineDistanceM(from.lat, from.lng, to.lat, to.lng);
  const destDistMap = new Map(destAccess.entries.map((d) => [d.stop.id, d.distanceM]));

  const candidateJourneys = [];

  if (directDistanceM <= 800) {
    const walkOnlyLeg = buildWalkLeg(from, to, directDistanceM, 'Direct Walk');
    candidateJourneys.push({
      id: `journey_walk_${Date.now()}`,
      totalDurationMin: walkOnlyLeg.durationMin,
      totalCost: 0,
      walkingDistanceM: directDistanceM,
      changes: 0,
      legs: [walkOnlyLeg],
      departAt,
    });
  }

  // BFS queue items: { currentStopId, rideSegments: [...], transferWalks: [...], usedRouteIds: Set, visitedStops: Set }
  const queue = [];

  originAccess.entries.forEach(({ stop, distanceM }) => {
    const startRoutes = graph.routesAtStop
      .get(stop.id)
      .filter(({ route }) => allowedModes.has(route.mode));

    startRoutes.forEach(({ route, stopIndex }) => {
      queue.push({
        boardStop: stop,
        boardIndex: stopIndex,
        route,
        originWalkM: distanceM,
        priorLegs: [],
        usedRouteIds: new Set([route.id]),
        transfersUsed: 0,
      });
    });
  });

  const bestSeenSignatures = new Map();

  while (queue.length > 0) {
    const state = queue.shift();
    const { route, boardIndex, boardStop, originWalkM, priorLegs, usedRouteIds, transfersUsed } =
      state;

    // Explore every stop along `route` from `boardIndex` in both directions
    for (let targetIdx = 0; targetIdx < route.stops.length; targetIdx += 1) {
      if (targetIdx === boardIndex) continue;

      const alightStopId = route.stops[targetIdx];
      const alightStop = graph.stopsById.get(alightStopId);
      if (!alightStop) continue;

      const rideLeg = buildRideLeg(route, boardIndex, targetIdx, graph.stopsById);

      // 1) Check if alightStop reaches destination directly
      if (destDistMap.has(alightStopId)) {
        const endWalkM = destDistMap.get(alightStopId);
        const legs = [];

        if (originWalkM > 25) {
          legs.push(
            buildWalkLeg(from, originWalkStop(priorLegs, boardStop), originWalkM, 'Walk to stop')
          );
        }

        legs.push(...priorLegs, rideLeg);

        if (endWalkM > 25) {
          legs.push(buildWalkLeg(alightStop, to, endWalkM, 'Walk to destination'));
        }

        // Compute totals accurately
        const finalLegs = rebuildOriginWalkIfNeeded(legs, from, priorLegs, boardStop, originWalkM);
        const summary = summarizeJourney(finalLegs, transfersUsed, departAt);
        const signature = finalLegs
          .filter((l) => l.mode !== 'walk')
          .map((l) => `${l.routeName}:${l.from.name}->${l.to.name}`)
          .join('|');

        const existing = bestSeenSignatures.get(signature);
        if (!existing || summary.totalDurationMin < existing.totalDurationMin) {
          bestSeenSignatures.set(signature, summary);
        }
      }

      // 2) Explore transfers if transfersUsed < MAX_TRANSFERS
      // Skip redundant transfers if this route itself already reaches a destination stop
      const routeReachesDestDirectly = route.stops.some((sid) => destDistMap.has(sid));
      if (transfersUsed < MAX_TRANSFERS && !routeReachesDestDirectly) {
        // Same-stop transfers
        const sameStopRoutes = graph.routesAtStop
          .get(alightStopId)
          .filter(
            ({ route: nextRoute }) =>
              !usedRouteIds.has(nextRoute.id) && allowedModes.has(nextRoute.mode)
          );

        sameStopRoutes.forEach(({ route: nextRoute, stopIndex: nextIdx }) => {
          const nextUsed = new Set(usedRouteIds);
          nextUsed.add(nextRoute.id);
          queue.push({
            boardStop: alightStop,
            boardIndex: nextIdx,
            route: nextRoute,
            originWalkM,
            priorLegs: [...priorLegs, rideLeg],
            usedRouteIds: nextUsed,
            transfersUsed: transfersUsed + 1,
          });
        });

        // Walking transfers within 400 m
        const nearbyTransfers = graph.transferNeighbors.get(alightStopId) || [];
        nearbyTransfers.forEach(({ stop: walkToStop, distanceM: walkDistM }) => {
          const nextStopRoutes = graph.routesAtStop
            .get(walkToStop.id)
            .filter(
              ({ route: nextRoute }) =>
                !usedRouteIds.has(nextRoute.id) && allowedModes.has(nextRoute.mode)
            );

          nextStopRoutes.forEach(({ route: nextRoute, stopIndex: nextIdx }) => {
            const nextUsed = new Set(usedRouteIds);
            nextUsed.add(nextRoute.id);
            const transferWalkLeg = buildWalkLeg(
              alightStop,
              walkToStop,
              walkDistM,
              'Transfer walk'
            );
            queue.push({
              boardStop: walkToStop,
              boardIndex: nextIdx,
              route: nextRoute,
              originWalkM,
              priorLegs: [...priorLegs, rideLeg, transferWalkLeg],
              usedRouteIds: nextUsed,
              transfersUsed: transfersUsed + 1,
            });
          });
        });
      }
    }
  }

  bestSeenSignatures.forEach((journey) => {
    candidateJourneys.push(journey);
  });

  // Deduplicate by route sequence (keep best per route-chain signature so user gets diverse options!)
  const byRouteChain = new Map();
  candidateJourneys.forEach((journey) => {
    const chainKey =
      journey.legs
        .filter((l) => l.mode !== 'walk')
        .map((l) => l.routeName)
        .join(' > ') || 'Direct Walk';
    const existing = byRouteChain.get(chainKey);
    if (!existing || scoreForSort(journey, sortBy) < scoreForSort(existing, sortBy)) {
      byRouteChain.set(chainKey, journey);
    }
  });

  const uniqueJourneys = Array.from(byRouteChain.values());
  uniqueJourneys.sort((a, b) => scoreForSort(a, sortBy) - scoreForSort(b, sortBy));

  return uniqueJourneys.slice(0, 5).map((j, index) => ({
    ...j,
    id: `journey_${index + 1}_${
      j.legs
        .filter((l) => l.mode !== 'walk')
        .map((l) => l.routeName.replace(/\s+/g, ''))
        .join('_') || 'walk'
    }`,
  }));
}

function originWalkStop(priorLegs, currentBoardStop) {
  if (priorLegs.length > 0) {
    return priorLegs[0].from;
  }
  return currentBoardStop;
}

function rebuildOriginWalkIfNeeded(legs, from, priorLegs, boardStop, originWalkM) {
  if (originWalkM <= 25) return legs;
  const firstTransit = legs.find((l) => l.mode !== 'walk');
  if (!firstTransit) return legs;
  const firstWalk = buildWalkLeg(
    from,
    firstTransit.from || originWalkStop(priorLegs, boardStop),
    originWalkM,
    'Walk to stop'
  );
  return [firstWalk, ...legs.slice(1)];
}

function summarizeJourney(legs, changes, departAt) {
  const totalDurationMin = legs.reduce((sum, leg) => sum + leg.durationMin, 0);
  const totalCost = legs.reduce((sum, leg) => sum + (leg.fare || 0), 0);
  const walkingDistanceM = legs
    .filter((leg) => leg.mode === 'walk')
    .reduce((sum, leg) => sum + leg.distanceM, 0);

  return {
    id: '',
    totalDurationMin,
    totalCost,
    walkingDistanceM,
    changes,
    departAt,
    legs: legs.map(({ fare, routeId, ...publicLeg }) => publicLeg),
  };
}

function scoreForSort(journey, sortBy) {
  if (sortBy === 'cheapest') {
    return journey.totalCost * 1000 + journey.totalDurationMin;
  }
  if (sortBy === 'least-walking') {
    return journey.walkingDistanceM * 100 + journey.totalDurationMin;
  }
  if (sortBy === 'fewest-changes') {
    return journey.changes * 10000 + journey.totalDurationMin;
  }
  // Default: fastest
  return journey.totalDurationMin * 100 + journey.changes * 10 + journey.walkingDistanceM * 0.01;
}
