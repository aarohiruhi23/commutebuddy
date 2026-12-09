import { describe, expect, it } from 'vitest';
import { bus56Stops } from '../data/demoData';
import { calculateStopEta } from './etaEngine';

describe('etaEngine.calculateStopEta', () => {
  it('computes ETA and distance when bus is before the selected stop', () => {
    const result = calculateStopEta({
      busPosition: [22.5968, 88.3455], // Stop 2: Golabari Crossing
      speedHistory: [20, 22, 24, 21],
      routeStops: bus56Stops,
      selectedStop: 'stop_4', // Howrah Station Complex
    });

    expect(result.passedStop).toBe(false);
    expect(result.distanceMetersAway).toBeGreaterThan(800);
    expect(result.minutesAway).toBeGreaterThanOrEqual(2);
    expect(result.confidence).toBe('high');
    expect(result.snappedPosition).not.toBeNull();
  });

  it('detects when the bus has already passed the selected stop', () => {
    const result = calculateStopEta({
      busPosition: [22.5726, 88.3489], // Stop 7: BBD Bag
      speedHistory: [24, 24, 24],
      routeStops: bus56Stops,
      selectedStop: 'stop_2', // Golabari Crossing
    });

    expect(result.passedStop).toBe(true);
    expect(result.minutesAway).toBeNull();
    expect(result.distanceMetersAway).toBeGreaterThan(1000);
  });

  it('uses minimum fallback speed (15 km/h) when bus is stopped or speed history is missing', () => {
    const stopped = calculateStopEta({
      busPosition: [22.6032, 88.3471], // Stop 1
      speedHistory: [0, 0, 0, 0],
      routeStops: bus56Stops,
      selectedStop: 'stop_3',
    });

    expect(stopped.effectiveSpeedKmh).toBe(15);
    expect(stopped.minutesAway).toBeGreaterThan(0);
    expect(stopped.confidence).toBe('low');

    const emptySpeeds = calculateStopEta({
      busPosition: [22.6032, 88.3471],
      speedHistory: [],
      routeStops: bus56Stops,
      selectedStop: 'stop_3',
    });

    expect(emptySpeeds.effectiveSpeedKmh).toBe(15);
    expect(emptySpeeds.confidence).toBe('low');
  });

  it('assigns medium confidence with single speed reading and low confidence when far off route', () => {
    const medium = calculateStopEta({
      busPosition: [22.5968, 88.3455],
      speedHistory: [20],
      routeStops: bus56Stops,
      selectedStop: 'stop_5',
    });
    expect(medium.confidence).toBe('medium');

    // ~1.5 km east off route -> poor snap accuracy => low confidence
    const offRoute = calculateStopEta({
      busPosition: [22.5968, 88.362],
      speedHistory: [20, 22, 21],
      routeStops: bus56Stops,
      selectedStop: 'stop_5',
    });
    expect(offRoute.confidence).toBe('low');
    expect(offRoute.snappedPosition).not.toBeNull();
  });

  it('returns low confidence null ETA when bus position or stops are missing', () => {
    const missing = calculateStopEta({
      busPosition: null,
      routeStops: bus56Stops,
      selectedStop: 'stop_1',
    });
    expect(missing.minutesAway).toBeNull();
    expect(missing.confidence).toBe('low');
  });
});
