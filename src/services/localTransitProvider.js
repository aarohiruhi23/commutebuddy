import transitData from '../data/transitData.json';
import { findJourneys, haversineDistanceM } from './routingEngine';

/**
 * Local Transit Provider (Phase 2)
 * ---------------------------------------------------------------------------
 * Reads from src/data/transitData.json and runs the in-browser graph routing engine.
 * Replace or extend this file when migrating to Supabase tables (`stops`, `routes`,
 * `route_stops`) or an external GTFS/OpenTripPlanner backend.
 */

const areaAliases = [
  { keyword: 'salkia', stopId: 'salkia_school', label: 'Salkia, Howrah' },
  { keyword: 'esplanade', stopId: 'esplanade_bus', label: 'Esplanade, Kolkata' },
  { keyword: 'howrah', stopId: 'howrah_station_bus', label: 'Howrah Station' },
  { keyword: 'sealdah', stopId: 'sealdah_rail', label: 'Sealdah Station' },
  { keyword: 'salt lake', stopId: 'karunamoyee_bus', label: 'Karunamoyee, Salt Lake' },
  { keyword: 'karunamoyee', stopId: 'karunamoyee_bus', label: 'Karunamoyee, Salt Lake' },
  { keyword: 'dakshineswar', stopId: 'dakshineswar_bus', label: 'Dakshineswar' },
  { keyword: 'shyambazar', stopId: 'shyambazar_bus', label: 'Shyambazar' },
  { keyword: 'park street', stopId: 'park_street_bus', label: 'Park Street' },
  { keyword: 'jadavpur', stopId: 'jadavpur_bus', label: 'Jadavpur 8B' },
  { keyword: 'tollygunge', stopId: 'tollygunge_metro', label: 'Tollygunge' },
  { keyword: 'gariahat', stopId: 'gariahat_bus', label: 'Gariahat' },
  { keyword: 'ballygunge', stopId: 'ballygunge_bus', label: 'Ballygunge' },
  { keyword: 'liluah', stopId: 'liluah_rail', label: 'Liluah' },
  { keyword: 'belur', stopId: 'belur_rail', label: 'Belur' },
  { keyword: 'bally', stopId: 'bally_khal', label: 'Bally' },
  { keyword: 'dum dum', stopId: 'dum_dum_metro', label: 'Dum Dum' },
  { keyword: 'bbd bag', stopId: 'bbd_bag', label: 'BBD Bag' },
  { keyword: 'dalhousie', stopId: 'bbd_bag', label: 'BBD Bag (Dalhousie)' },
];

export function resolvePlaceToCoords(placeInput) {
  if (!placeInput) return null;

  // Already a coordinate object { name, lat, lng }
  if (
    typeof placeInput === 'object' &&
    placeInput.lat != null &&
    placeInput.lng != null
  ) {
    return {
      name: placeInput.name || `${placeInput.lat.toFixed(4)}, ${placeInput.lng.toFixed(4)}`,
      lat: Number(placeInput.lat),
      lng: Number(placeInput.lng),
    };
  }

  const query = String(placeInput).trim().toLowerCase();
  if (!query) return null;

  // Match exact or partial stop name in local dataset
  const matchedStop = transitData.stops.find(
    (s) => s.name.toLowerCase() === query || s.name.toLowerCase().includes(query)
  );
  if (matchedStop) {
    return {
      name: matchedStop.name,
      lat: matchedStop.lat,
      lng: matchedStop.lng,
    };
  }

  // Match neighborhood alias
  const alias = areaAliases.find((a) => query.includes(a.keyword));
  if (alias) {
    const stop = transitData.stops.find((s) => s.id === alias.stopId);
    if (stop) {
      return {
        name: typeof placeInput === 'string' ? placeInput.trim() : alias.label,
        lat: stop.lat,
        lng: stop.lng,
      };
    }
  }

  return null;
}

export function getAllLocalStops() {
  return transitData.stops;
}

export function getNearestStopInfo(lat, lng) {
  let nearest = null;
  let minDistance = Infinity;
  transitData.stops.forEach((stop) => {
    const d = haversineDistanceM(lat, lng, stop.lat, stop.lng);
    if (d < minDistance) {
      minDistance = d;
      nearest = stop;
    }
  });
  return nearest ? { stop: nearest, distanceM: minDistance } : null;
}

export async function getLocalRoutes({ from, to, departAt = null, preferences = {} }) {
  const origin = resolvePlaceToCoords(from);
  const destination = resolvePlaceToCoords(to);

  if (!origin || !destination) {
    return [];
  }

  const journeys = findJourneys({
    dataset: transitData,
    from: origin,
    to: destination,
    departAt,
    preferences,
  });

  // Strip internal fields and enforce exact contract
  return journeys.map((journey) => ({
    id: journey.id,
    totalDurationMin: journey.totalDurationMin,
    totalCost: journey.totalCost,
    walkingDistanceM: journey.walkingDistanceM,
    changes: journey.changes,
    legs: journey.legs.map((leg) => ({
      mode: leg.mode,
      routeName: leg.routeName,
      from: leg.from,
      to: leg.to,
      durationMin: leg.durationMin,
      distanceM: leg.distanceM,
      stops: leg.stops,
      frequencyMin: leg.frequencyMin,
    })),
  }));
}
