import { describe, expect, it } from 'vitest';
import { buildDailyDedupKey, evaluateBusAlertCandidates, isWithinTimeWindow } from './alertRules';

const baseTrip = {
  id: 'trip_1',
  user_id: 'user_1',
  is_active: true,
  active_days: [1, 2, 3, 4, 5], // Mon-Fri
  alert_window_start: '07:30',
  alert_window_end: '09:30',
};

const baseBus = { id: 'bus_56', bus_number: 'Bus 56', is_active: true };
const baseStop = { id: 'stop_1', name: 'Salkia School Road' };

describe('alertRules', () => {
  it('triggers 15-min, 5-min, approaching, delay, and tracking-unavailable alerts appropriately', () => {
    const nowMs = Date.UTC(2026, 11, 7, 3, 0, 0); // 03:00 UTC

    const freshLocation = {
      speed: 22,
      recorded_at: new Date(nowMs - 10_000).toISOString(),
    };

    const alert15 = evaluateBusAlertCandidates({
      trip: baseTrip,
      bus: baseBus,
      stop: baseStop,
      latestLocation: freshLocation,
      eta: { passedStop: false, distanceMetersAway: 3200, minutesAway: 12 },
      weekday: 1,
      currentHHMM: '08:00',
      tripDate: '2026-12-07',
      nowMs,
    });
    expect(alert15.map((a) => a.type)).toEqual(['minutes_15']);

    const alert5 = evaluateBusAlertCandidates({
      trip: baseTrip,
      bus: baseBus,
      stop: baseStop,
      latestLocation: freshLocation,
      eta: { passedStop: false, distanceMetersAway: 1200, minutesAway: 4 },
      weekday: 1,
      currentHHMM: '08:05',
      tripDate: '2026-12-07',
      nowMs,
    });
    expect(alert5.map((a) => a.type)).toEqual(['minutes_5']);

    const alertApproaching = evaluateBusAlertCandidates({
      trip: baseTrip,
      bus: baseBus,
      stop: baseStop,
      latestLocation: freshLocation,
      eta: { passedStop: false, distanceMetersAway: 350, minutesAway: 1 },
      weekday: 1,
      currentHHMM: '08:08',
      tripDate: '2026-12-07',
      nowMs,
    });
    expect(alertApproaching.map((a) => a.type)).toEqual(['approaching']);

    const alertDelay = evaluateBusAlertCandidates({
      trip: baseTrip,
      bus: baseBus,
      stop: baseStop,
      latestLocation: { speed: 4, recorded_at: new Date(nowMs - 15_000).toISOString() },
      eta: { passedStop: false, distanceMetersAway: 2200, minutesAway: 10 },
      weekday: 1,
      currentHHMM: '08:00',
      tripDate: '2026-12-07',
      nowMs,
    });
    expect(alertDelay.map((a) => a.type)).toEqual(['delay', 'minutes_15']);

    const alertUnavailable = evaluateBusAlertCandidates({
      trip: baseTrip,
      bus: baseBus,
      stop: baseStop,
      latestLocation: { speed: 20, recorded_at: new Date(nowMs - 150_000).toISOString() },
      eta: null,
      weekday: 1,
      currentHHMM: '08:00',
      tripDate: '2026-12-07',
      nowMs,
    });
    expect(alertUnavailable.map((a) => a.type)).toEqual(['tracking_unavailable']);
  });

  it('respects quiet hours including midnight wraparound', () => {
    expect(isWithinTimeWindow('23:30', '22:00', '06:00')).toBe(true);
    expect(isWithinTimeWindow('05:45', '22:00', '06:00')).toBe(true);
    expect(isWithinTimeWindow('08:15', '22:00', '06:00')).toBe(false);

    const nowMs = Date.UTC(2026, 11, 7, 3, 0, 0);
    const suppressed = evaluateBusAlertCandidates({
      trip: baseTrip,
      bus: baseBus,
      stop: baseStop,
      latestLocation: { speed: 20, recorded_at: new Date(nowMs - 5_000).toISOString() },
      eta: { passedStop: false, distanceMetersAway: 300, minutesAway: 1 },
      prefs: { quiet_hours_start: '07:45', quiet_hours_end: '08:30' },
      weekday: 1,
      currentHHMM: '08:00',
      tripDate: '2026-12-07',
      nowMs,
    });
    expect(suppressed).toEqual([]);
  });

  it('deduplicates repeated alerts for the same bus, stop, type, and trip date', () => {
    const nowMs = Date.UTC(2026, 11, 7, 3, 0, 0);
    const sentToday = new Set([
      buildDailyDedupKey({
        userId: 'user_1',
        busId: 'bus_56',
        stopId: 'stop_1',
        type: 'approaching',
        tripDate: '2026-12-07',
      }),
    ]);

    const secondPass = evaluateBusAlertCandidates({
      trip: baseTrip,
      bus: baseBus,
      stop: baseStop,
      latestLocation: { speed: 20, recorded_at: new Date(nowMs - 5_000).toISOString() },
      eta: { passedStop: false, distanceMetersAway: 250, minutesAway: 1 },
      weekday: 1,
      currentHHMM: '08:10',
      tripDate: '2026-12-07',
      nowMs,
      sentKeysToday: sentToday,
    });

    expect(secondPass).toEqual([]);
  });
});
