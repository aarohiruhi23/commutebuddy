import { describe, expect, it } from 'vitest';
import { getBackupJourneys } from './alternativeRoutesService';

describe('alternativeRoutesService.getBackupJourneys', () => {
  it('returns backup options avoiding Bus 56 when Bus 56 is delayed or disrupted', async () => {
    const backups = await getBackupJourneys({
      from: { name: 'Salkia School Road', lat: 22.6032, lng: 88.3471 },
      to: { name: 'Esplanade Bus Terminus', lat: 22.5649, lng: 88.3519 },
      avoidBusNumber: 'Bus 56',
      limit: 3,
    });

    expect(backups.length).toBeGreaterThan(0);
    expect(backups[0].backupTag).toBeTruthy();
    expect(backups[0].title).toBeTruthy();
    const firstAvoidsBus56 = backups[0].legs.every(
      (leg) => leg.mode === 'walk' || !leg.routeName.toLowerCase().includes('bus 56')
    );
    expect(firstAvoidsBus56).toBe(true);
  });

  it('suggests Metro or Rail alternatives when an official disruption hits the corridor', async () => {
    const backups = await getBackupJourneys({
      from: { name: 'Howrah Maidan', lat: 22.5839, lng: 88.3381 },
      to: { name: 'Esplanade Bus Terminus', lat: 22.5649, lng: 88.3519 },
      avoidBusNumber: 'Bus 56',
    });

    expect(backups.length).toBeGreaterThan(0);
    const hasRailOrMetro = backups.some((b) =>
      b.legs.some((leg) => leg.mode === 'metro' || leg.mode === 'train')
    );
    expect(hasRailOrMetro).toBe(true);
  });

  it('returns an empty array cleanly when no transit stops exist near origin', async () => {
    const backups = await getBackupJourneys({
      from: { name: 'Out of service', lat: 24.5, lng: 90.5 },
      to: { name: 'Esplanade', lat: 22.5649, lng: 88.3519 },
      avoidBusNumber: 'Bus 56',
    });
    expect(backups).toEqual([]);
  });
});
