import { getLocalRoutes } from './localTransitProvider';

/**
 * Transport Data Provider Facade
 * ---------------------------------------------------------------------------
 * All UI screens call `getRoutes(...)` from this module rather than talking to
 * a routing engine or database directly.
 *
 * HOW TO SWAP IN A REAL PROVIDER LATER:
 * 1. Official GTFS / OpenTripPlanner / Google / Transit API:
 *    Create `src/services/gtfsTransitProvider.js` that queries your backend API
 *    and normalizes the response into the fixed Journey format below.
 * 2. Supabase-backed Dataset:
 *    Create `src/services/supabaseTransitProvider.js` that fetches stops and
 *    routes from Supabase (`supabase.from('stops').select(...)`) or calls a
 *    Supabase Edge Function running Dijkstra/RAPTOR.
 * 3. Swap the delegation inside `getRoutes` below from `getLocalRoutes` to your
 *    new provider—zero changes required in React components or pages!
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
  return getLocalRoutes({ from, to, departAt, preferences });
}
