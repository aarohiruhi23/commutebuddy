import { describe, expect, it } from 'vitest';
import transitData from '../data/transitData.json';
import { findJourneys } from './routingEngine';

const salkia = { name: 'Salkia', lat: 22.6032, lng: 88.3471 };
const esplanade = { name: 'Esplanade', lat: 22.5649, lng: 88.3519 };

describe('routingEngine.findJourneys', () => {
  it('finds direct and multi-modal routes from Salkia to Esplanade', () => {
    const journeys = findJourneys({
      dataset: transitData,
      from: salkia,
      to: esplanade,
      preferences: { sortBy: 'fastest', allowedModes: ['bus', 'train', 'metro'] },
    });

    expect(journeys.length).toBeGreaterThanOrEqual(2);
    const hasBus56 = journeys.some((j) =>
      j.legs.some((leg) => leg.mode === 'bus' && leg.routeName.includes('Bus 56'))
    );
    expect(hasBus56).toBe(true);
    journeys.forEach((j) => {
      expect(j.changes).toBeLessThanOrEqual(2);
      expect(j.totalDurationMin).toBeGreaterThan(0);
    });
  });

  it('respects walking limits and returns empty when origin is >1 km from all stops', () => {
    const remotePoint = { name: 'Remote Island', lat: 23.4, lng: 89.2 };
    const journeys = findJourneys({
      dataset: transitData,
      from: remotePoint,
      to: esplanade,
    });
    expect(journeys).toEqual([]);
  });

  it('handles missing coordinates and disabled transit modes gracefully', () => {
    expect(
      findJourneys({
        dataset: transitData,
        from: { name: 'Salkia', lat: null, lng: null },
        to: esplanade,
      })
    ).toEqual([]);

    const metroOnly = findJourneys({
      dataset: transitData,
      from: salkia,
      to: esplanade,
      preferences: { allowedModes: ['metro'] },
    });
    // Salkia has no metro station within 1 km
    expect(metroOnly).toEqual([]);
  });

  it('sorts results according to fastest, cheapest, least-walking, and fewest-changes', () => {
    const fastest = findJourneys({
      dataset: transitData,
      from: salkia,
      to: esplanade,
      preferences: { sortBy: 'fastest', allowedModes: ['bus', 'train', 'metro'] },
    });
    const cheapest = findJourneys({
      dataset: transitData,
      from: salkia,
      to: esplanade,
      preferences: { sortBy: 'cheapest', allowedModes: ['bus', 'train', 'metro'] },
    });
    const leastWalk = findJourneys({
      dataset: transitData,
      from: salkia,
      to: esplanade,
      preferences: { sortBy: 'least-walking', allowedModes: ['bus', 'train', 'metro'] },
    });
    const fewestChanges = findJourneys({
      dataset: transitData,
      from: salkia,
      to: esplanade,
      preferences: { sortBy: 'fewest-changes', allowedModes: ['bus', 'train', 'metro'] },
    });

    for (let i = 1; i < fastest.length; i += 1) {
      expect(fastest[i].totalDurationMin).toBeGreaterThanOrEqual(fastest[i - 1].totalDurationMin);
    }
    for (let i = 1; i < cheapest.length; i += 1) {
      expect(cheapest[i].totalCost).toBeGreaterThanOrEqual(cheapest[i - 1].totalCost);
    }
    for (let i = 1; i < leastWalk.length; i += 1) {
      expect(leastWalk[i].walkingDistanceM).toBeGreaterThanOrEqual(
        leastWalk[i - 1].walkingDistanceM
      );
    }
    for (let i = 1; i < fewestChanges.length; i += 1) {
      expect(fewestChanges[i].changes).toBeGreaterThanOrEqual(fewestChanges[i - 1].changes);
    }
  });
});
