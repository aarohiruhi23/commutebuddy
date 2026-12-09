import transitFallbackData from '../data/transitData.json';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { findJourneys, haversineDistanceM } from './routingEngine';

/**
 * Supabase Transit Provider (Phase 6)
 * ---------------------------------------------------------------------------
 * Loads stops (`bus_stops`), routes (`bus_routes`), and ordered stop chains
 * (`route_stops`) from Supabase, caches them strictly in JS memory (NO localStorage)
 * with a 5-minute refresh TTL, and feeds them into `routingEngine.js`.
 *
 * Falls back transparently to `src/data/transitData.json` ONLY when Supabase
 * is unconfigured or unreachable, exposing `getTransitDataStatus()` so the UI
 * can show an honest `"Offline data"` notice.
 */

const CACHE_TTL_MS = 5 * 60 * 1000;

let memoryCache = {
  dataset: transitFallbackData,
  source: isSupabaseConfigured ? 'pending' : 'offline',
  offlineNotice: !isSupabaseConfigured,
  reason: isSupabaseConfigured ? null : 'Supabase not configured',
  fetchedAt: 0,
};

let inFlightPromise = null;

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

export function getTransitDataStatus() {
  return {
    source: memoryCache.source,
    offlineNotice: memoryCache.offlineNotice,
    reason: memoryCache.reason,
    stopsCount: memoryCache.dataset?.stops?.length || 0,
    routesCount: memoryCache.dataset?.routes?.length || 0,
  };
}

export async function loadTransitDataset(forceRefresh = false) {
  if (!isSupabaseConfigured || !supabase) {
    memoryCache = {
      dataset: transitFallbackData,
      source: 'offline',
      offlineNotice: true,
      reason: 'Using bundled offline transit dataset',
      fetchedAt: Date.now(),
    };
    return memoryCache.dataset;
  }

  const cacheIsFresh =
    !forceRefresh &&
    memoryCache.source === 'supabase' &&
    Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS;

  if (cacheIsFresh) {
    return memoryCache.dataset;
  }

  if (inFlightPromise && !forceRefresh) {
    return inFlightPromise;
  }

  inFlightPromise = (async () => {
    try {
      const [stopsRes, routesRes, routeStopsRes] = await Promise.all([
        supabase
          .from('bus_stops')
          .select('id, slug, name, latitude, longitude, transport_type')
          .order('name'),
        supabase
          .from('bus_routes')
          .select(
            'id, slug, route_name, bus_id, direction, transport_type, fare, avg_speed_kmh, frequency_min, description'
          )
          .order('route_name'),
        supabase
          .from('route_stops')
          .select('route_id, stop_id, stop_order')
          .order('stop_order', { ascending: true }),
      ]);

      if (stopsRes.error) throw stopsRes.error;
      if (routesRes.error) throw routesRes.error;
      if (routeStopsRes.error) throw routeStopsRes.error;

      const dbStops = stopsRes.data || [];
      const dbRoutes = routesRes.data || [];
      const dbRouteStops = routeStopsRes.data || [];

      if (dbStops.length < 2 || dbRoutes.length === 0 || dbRouteStops.length === 0) {
        throw new Error('Supabase transit tables are empty or incomplete.');
      }

      const stopKeyByUuid = new Map();
      const formattedStops = dbStops.map((s) => {
        const key = s.slug || s.id;
        stopKeyByUuid.set(s.id, key);
        return {
          id: key,
          dbId: s.id,
          name: s.name,
          lat: Number(s.latitude),
          lng: Number(s.longitude),
          type: s.transport_type || 'bus',
        };
      });

      const stopsByRouteId = new Map();
      const sortedRouteStops = [...dbRouteStops].sort(
        (a, b) => Number(a.stop_order || 0) - Number(b.stop_order || 0)
      );
      for (const rs of sortedRouteStops) {
        const key = stopKeyByUuid.get(rs.stop_id);
        if (!key) continue;
        const list = stopsByRouteId.get(rs.route_id) || [];
        list.push(key);
        stopsByRouteId.set(rs.route_id, list);
      }

      const formattedRoutes = dbRoutes
        .map((r) => ({
          id: r.slug || r.id,
          dbId: r.id,
          busId: r.bus_id || null,
          name: r.route_name,
          mode: r.transport_type || 'bus',
          description: r.description || r.direction || '',
          fare: Number(r.fare ?? 15),
          avgSpeedKmh: Number(r.avg_speed_kmh ?? 20),
          frequencyMin: Number(r.frequency_min ?? 10),
          stops: stopsByRouteId.get(r.id) || [],
        }))
        .filter((r) => r.stops.length >= 2);

      if (formattedRoutes.length === 0) {
        throw new Error('No routes with ordered stops found in Supabase.');
      }

      const normalizedDataset = {
        city: 'Kolkata & Howrah, India',
        stops: formattedStops,
        routes: formattedRoutes,
      };

      memoryCache = {
        dataset: normalizedDataset,
        source: 'supabase',
        offlineNotice: false,
        reason: null,
        fetchedAt: Date.now(),
      };

      return normalizedDataset;
    } catch (err) {
      memoryCache = {
        dataset: transitFallbackData,
        source: 'offline',
        offlineNotice: true,
        reason: err?.message || 'Unable to reach Supabase transit tables',
        fetchedAt: Date.now(),
      };
      return transitFallbackData;
    } finally {
      inFlightPromise = null;
    }
  })();

  return inFlightPromise;
}

export function getCachedStops() {
  return memoryCache.dataset?.stops || transitFallbackData.stops;
}

export function resolvePlaceToCoords(placeInput) {
  if (!placeInput) return null;

  if (typeof placeInput === 'object' && placeInput.lat != null && placeInput.lng != null) {
    return {
      name:
        placeInput.name ||
        `${Number(placeInput.lat).toFixed(4)}, ${Number(placeInput.lng).toFixed(4)}`,
      lat: Number(placeInput.lat),
      lng: Number(placeInput.lng),
    };
  }

  const query = String(placeInput).trim().toLowerCase();
  if (!query) return null;

  const stops = getCachedStops();
  const matchedStop = stops.find(
    (s) => s.name.toLowerCase() === query || s.name.toLowerCase().includes(query)
  );
  if (matchedStop) {
    return {
      name: matchedStop.name,
      lat: matchedStop.lat,
      lng: matchedStop.lng,
    };
  }

  const alias = areaAliases.find((a) => query.includes(a.keyword));
  if (alias) {
    const stop = stops.find((s) => s.id === alias.stopId);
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

export function getNearestStopInfo(lat, lng) {
  const stops = getCachedStops();
  let nearest = null;
  let minDistance = Infinity;
  stops.forEach((stop) => {
    const d = haversineDistanceM(lat, lng, stop.lat, stop.lng);
    if (d < minDistance) {
      minDistance = d;
      nearest = stop;
    }
  });
  return nearest ? { stop: nearest, distanceM: minDistance } : null;
}

export async function getSupabaseRoutes({ from, to, departAt = null, preferences = {} }) {
  const dataset = await loadTransitDataset();
  const origin = resolvePlaceToCoords(from);
  const destination = resolvePlaceToCoords(to);

  if (!origin || !destination) {
    return [];
  }

  const journeys = findJourneys({
    dataset,
    from: origin,
    to: destination,
    departAt,
    preferences,
  });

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
