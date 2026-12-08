import {
  getCachedStops,
  getNearestStopInfo as getProviderNearestStop,
  getSupabaseRoutes,
  getTransitDataStatus,
  loadTransitDataset,
  resolvePlaceToCoords as resolveProviderPlace,
} from './supabaseTransitProvider';

/**
 * Transport Data Provider Facade
 * ---------------------------------------------------------------------------
 * All UI screens call `getRoutes(...)` from this module rather than talking to
 * a routing engine or database directly.
 *
 * Phase 6 delegates to `supabaseTransitProvider.js`, which queries `bus_stops`,
 * `bus_routes`, and `route_stops` in Supabase, caches them in memory with a
 * refresh interval (no localStorage), and falls back to `transitData.json`
 * only when Supabase is unconfigured or unreachable ("Offline data" notice).
 *
 * Fixed Journey Object Contract:
 * {
 *   id: string,
 *   totalDurationMin: number,
 *   totalCost: number,
 *   walkingDistanceM: number,
 *   changes: number,
 *   legs: [
 *     {
 *       mode: "walk" | "bus" | "train" | "metro",
 *       routeName: string,
 *       from: { name: string, lat: number, lng: number },
 *       to: { name: string, lat: number, lng: number },
 *       durationMin: number,
 *       distanceM: number,
 *       stops: [{ name: string, lat: number, lng: number }],
 *       frequencyMin: number
 *     }
 *   ]
 * }
 */
export async function getRoutes({ from, to, departAt = null, preferences = {} }) {
  return getSupabaseRoutes({ from, to, departAt, preferences });
}

export {
  getCachedStops,
  getProviderNearestStop as getNearestStopInfo,
  getTransitDataStatus,
  loadTransitDataset,
  resolveProviderPlace as resolvePlaceToCoords,
};
