import { describe, expect, it, vi } from 'vitest';

const mockTables = {
  bus_stops: [
    {
      id: 'stop-uuid-1',
      slug: 'salkia_school',
      name: 'Salkia School Road',
      latitude: 22.6032,
      longitude: 88.3471,
      transport_type: 'bus',
    },
    {
      id: 'stop-uuid-2',
      slug: 'esplanade_bus',
      name: 'Esplanade Bus Terminus',
      latitude: 22.5649,
      longitude: 88.3519,
      transport_type: 'bus',
    },
  ],
  bus_routes: [
    {
      id: 'route-uuid-56',
      slug: 'bus_56',
      route_name: 'Bus 56',
      bus_id: 'bus-uuid-56',
      direction: 'Salkia – Esplanade',
      transport_type: 'bus',
      fare: 15,
      avg_speed_kmh: 20,
      frequency_min: 8,
      description: 'Direct Salkia to Esplanade bus',
    },
  ],
  // Intentionally out-of-order to verify client-side stop_order sorting
  route_stops: [
    { route_id: 'route-uuid-56', stop_id: 'stop-uuid-2', stop_order: 2 },
    { route_id: 'route-uuid-56', stop_id: 'stop-uuid-1', stop_order: 1 },
  ],
};

vi.mock('../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: vi.fn((table) => ({
      select: vi.fn(() => ({
        order: vi.fn(() => Promise.resolve({ data: mockTables[table] || [], error: null })),
      })),
    })),
  },
}));

import {
  getSupabaseRoutes,
  getTransitDataStatus,
  loadTransitDataset,
} from './supabaseTransitProvider';

describe('supabaseTransitProvider', () => {
  it('fetches bus_stops, bus_routes, and route_stops in stop_order and marks source as supabase', async () => {
    const dataset = await loadTransitDataset(true);
    const status = getTransitDataStatus();

    expect(status.source).toBe('supabase');
    expect(status.offlineNotice).toBe(false);
    expect(dataset.stops).toHaveLength(2);
    expect(dataset.routes).toHaveLength(1);
    expect(dataset.routes[0].stops).toEqual(['salkia_school', 'esplanade_bus']);

    const journeys = await getSupabaseRoutes({
      from: 'Salkia',
      to: 'Esplanade',
      preferences: { sortBy: 'fastest', allowedModes: ['bus'] },
    });

    expect(journeys.length).toBeGreaterThanOrEqual(1);
    expect(journeys[0].legs.some((l) => l.routeName === 'Bus 56')).toBe(true);
  });
});
