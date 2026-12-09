import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockChannelHandlers = [];
const mockChannelObj = {
  on: vi.fn((_eventType, filter, callback) => {
    mockChannelHandlers.push({ filter, callback });
    return mockChannelObj;
  }),
  subscribe: vi.fn((cb) => {
    if (cb) cb('SUBSCRIBED');
    return mockChannelObj;
  }),
};

const mockState = {
  busRow: null,
  routeRow: null,
  routeStopsRows: [],
  latestLocationRow: null,
};

function createChain(table) {
  const chain = {
    select: vi.fn(() => chain),
    ilike: vi.fn(() => chain),
    eq: vi.fn(() => chain),
    order: vi.fn(() => chain),
    limit: vi.fn(() => {
      if (table === 'buses') {
        return Promise.resolve({ data: mockState.busRow ? [mockState.busRow] : [], error: null });
      }
      if (table === 'bus_routes') {
        return Promise.resolve({
          data: mockState.routeRow ? [mockState.routeRow] : [],
          error: null,
        });
      }
      return Promise.resolve({ data: [], error: null });
    }),
    maybeSingle: vi.fn(() => {
      if (table === 'latest_bus_locations') {
        return Promise.resolve({ data: mockState.latestLocationRow, error: null });
      }
      return Promise.resolve({ data: null, error: null });
    }),
    then: (resolve, reject) => {
      if (table === 'route_stops') {
        return Promise.resolve({ data: mockState.routeStopsRows, error: null }).then(
          resolve,
          reject
        );
      }
      return Promise.resolve({ data: [], error: null }).then(resolve, reject);
    },
  };
  return chain;
}

vi.mock('../lib/supabaseClient', () => ({
  isSupabaseConfigured: true,
  supabase: {
    from: vi.fn((table) => createChain(table)),
    channel: vi.fn(() => mockChannelObj),
    removeChannel: vi.fn(() => Promise.resolve()),
  },
}));

import { useLiveBusTracking } from './useLiveBusTracking';

describe('useLiveBusTracking in live Supabase mode', () => {
  beforeEach(() => {
    mockChannelHandlers.length = 0;
    vi.clearAllMocks();
    mockState.busRow = {
      id: '56000000-0000-4000-8000-000000000230',
      bus_number: 'Bus 230',
      operator: 'CSTC North–Central Line',
      is_active: false,
    };
    mockState.routeRow = {
      id: '56000000-0000-4000-8000-000000000157',
      route_name: 'Bus 230',
    };
    mockState.routeStopsRows = [
      {
        stop_order: 2,
        bus_stops: {
          id: 'stop-uuid-2',
          name: 'Dakshineswar Gate',
          latitude: 22.6552,
          longitude: 88.3578,
        },
      },
      {
        stop_order: 1,
        bus_stops: {
          id: 'stop-uuid-1',
          name: 'Bally Khal',
          latitude: 22.6486,
          longitude: 88.3418,
        },
      },
    ];
    mockState.latestLocationRow = null;
  });

  it('never leaks fake demo coordinates when latest_bus_locations is empty', async () => {
    const { result } = renderHook(() =>
      useLiveBusTracking({ busNumber: 'Bus 230', selectedStopId: '' })
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.isDemoMode).toBe(false);
    expect(result.current.hasLiveTelemetry).toBe(false);
    expect(result.current.telemetrySource).toBe('none');
    expect(result.current.currentPosition).toBeNull();
    expect(result.current.currentSpeedKmh).toBeNull();
    expect(result.current.recordedAt).toBeNull();
    expect(result.current.eta.minutesAway).toBeNull();
    expect(result.current.liveStatus).toBe('Not operating');
    expect(result.current.stops.map((s) => s.name)).toEqual(['Bally Khal', 'Dakshineswar Gate']);
  });

  it('displays real Supabase GPS coordinates and responds to Realtime updates', async () => {
    mockState.busRow.is_active = true;
    mockState.latestLocationRow = {
      bus_id: '56000000-0000-4000-8000-000000000230',
      latitude: 22.6495,
      longitude: 88.344,
      speed: 24,
      heading: 75,
      recorded_at: new Date().toISOString(),
    };

    const { result } = renderHook(() =>
      useLiveBusTracking({ busNumber: 'Bus 230', selectedStopId: 'stop-uuid-2' })
    );

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });

    expect(result.current.hasLiveTelemetry).toBe(true);
    expect(result.current.telemetrySource).toBe('realtime');
    expect(result.current.currentPosition).toEqual([22.6495, 88.344]);
    expect(result.current.currentSpeedKmh).toBe(24);
    expect(result.current.liveStatus).toBe('Live');
    expect(result.current.selectedStop?.name).toBe('Dakshineswar Gate');

    const locHandler = mockChannelHandlers.find(
      (h) => h.filter.table === 'latest_bus_locations'
    )?.callback;
    expect(locHandler).toBeDefined();

    act(() => {
      locHandler({
        eventType: 'UPDATE',
        new: {
          latitude: 22.652,
          longitude: 88.351,
          speed: 28,
          heading: 82,
          recorded_at: new Date().toISOString(),
        },
      });
    });

    expect(result.current.currentPosition).toEqual([22.652, 88.351]);
    expect(result.current.currentSpeedKmh).toBe(28);
  });
});
