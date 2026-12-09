import { describe, expect, it } from 'vitest';
import { bus56Stops } from '../data/demoData';
import { detectCommunityDisruptionSignal, evaluateReportVerification } from './communityService';

describe('communityService verification & disruption detection', () => {
  it('matches bus_arrived report with nearby Official GPS', () => {
    const badge = evaluateReportVerification(
      { reportType: 'bus_arrived', stopId: 'stop_1', stopName: 'Salkia School Road' },
      {
        busActive: true,
        secondsAgo: 10,
        currentSpeedKmh: 18,
        currentPosition: [22.6031, 88.347],
        stops: bus56Stops,
      }
    );
    expect(badge).toBe('Matches live data');
  });

  it('marks bus_arrived report as contradicting live data when GPS is far away', () => {
    const badge = evaluateReportVerification(
      { reportType: 'bus_arrived', stopId: 'stop_1', stopName: 'Salkia School Road' },
      {
        busActive: true,
        secondsAgo: 10,
        currentSpeedKmh: 22,
        currentPosition: [22.5649, 88.3519], // Esplanade (~4.3 km away)
        stops: bus56Stops,
      }
    );
    expect(badge).toBe('Contradicts live data');
  });

  it('marks not_operating as contradicting live data when bus is actively moving', () => {
    const badge = evaluateReportVerification(
      { reportType: 'not_operating' },
      {
        busActive: true,
        secondsAgo: 8,
        currentSpeedKmh: 20,
        currentPosition: [22.59, 88.345],
        stops: bus56Stops,
      }
    );
    expect(badge).toBe('Contradicts live data');
  });

  it('falls back to Community confirmed, Disputed, and Unverified based on vote counts', () => {
    expect(
      evaluateReportVerification({ reportType: 'other', confirmCount: 4, disputeCount: 1 })
    ).toBe('Community confirmed');
    expect(
      evaluateReportVerification({ reportType: 'other', confirmCount: 1, disputeCount: 3 })
    ).toBe('Disputed');
    expect(
      evaluateReportVerification({ reportType: 'other', confirmCount: 1, disputeCount: 0 })
    ).toBe('Unverified');
  });

  it('detects active community disruption signals and ignores non-active reports', () => {
    const signal = detectCommunityDisruptionSignal([
      { status: 'active', reportType: 'bus_delayed' },
    ]);
    expect(signal?.reason).toBe('delayed');

    const crowdSignal = detectCommunityDisruptionSignal([
      { status: 'active', reportType: 'overcrowded', crowdLevel: 'very_crowded' },
    ]);
    expect(crowdSignal?.reason).toBe('crowded');

    const none = detectCommunityDisruptionSignal([
      { status: 'expired', reportType: 'not_operating' },
      { status: 'active', reportType: 'bus_arrived' },
    ]);
    expect(none).toBeNull();
  });
});
