import { getRoutes } from './transitProvider';

/**
 * Alternative / Backup Routes Service (Phase 5)
 * ---------------------------------------------------------------------------
 * Uses the Phase 2 `getRoutes` provider to suggest realistic backup journeys
 * (e.g. Metro Green Line, Local Train, or alternative buses) whenever the user's
 * preferred bus is delayed, very crowded, or not operating.
 */
export async function getBackupJourneys({
  from,
  to,
  avoidBusNumber = 'Bus 56',
  limit = 3,
} = {}) {
  const origin = from || { name: 'Salkia School Road', lat: 22.6032, lng: 88.3471 };
  const destination = to || { name: 'Esplanade Bus Terminus', lat: 22.5649, lng: 88.3519 };

  const allRoutes = await getRoutes({
    from: origin,
    to: destination,
    preferences: {
      sortBy: 'fastest',
      allowedModes: ['bus', 'train', 'metro'],
    },
  });

  const normalizedAvoid = String(avoidBusNumber).trim().toLowerCase();

  // Prefer journeys that avoid the disrupted bus completely
  const avoidingDisruptedBus = allRoutes.filter((journey) => {
    const transitLegs = journey.legs.filter((l) => l.mode !== 'walk');
    if (transitLegs.length === 0) return false;
    return !transitLegs.some((leg) =>
      String(leg.routeName).toLowerCase().includes(normalizedAvoid)
    );
  });

  // Secondary fallback: multi-modal routes (Metro / Train) even if a feeder leg shares corridor
  const multimodalAlternatives = allRoutes.filter((journey) => {
    const transitLegs = journey.legs.filter((l) => l.mode !== 'walk');
    return transitLegs.some((l) => l.mode === 'metro' || l.mode === 'train');
  });

  const combined = [...avoidingDisruptedBus];
  for (const alt of multimodalAlternatives) {
    if (!combined.some((item) => item.id === alt.id)) {
      combined.push(alt);
    }
  }

  return combined.slice(0, limit).map((journey) => {
    const transitLegs = journey.legs.filter((l) => l.mode !== 'walk');
    const usesMetro = transitLegs.some((l) => l.mode === 'metro');
    const usesTrain = transitLegs.some((l) => l.mode === 'train');
    const avoidsPreferred = !transitLegs.some((l) =>
      String(l.routeName).toLowerCase().includes(normalizedAvoid)
    );

    let backupTag = 'Alternative bus route';
    if (avoidsPreferred && usesMetro) backupTag = `Avoids ${avoidBusNumber} · Metro`;
    else if (avoidsPreferred && usesTrain) backupTag = `Avoids ${avoidBusNumber} · Local Train`;
    else if (usesMetro) backupTag = 'Metro Green Line backup';
    else if (usesTrain) backupTag = 'Suburban Rail backup';

    return {
      ...journey,
      backupTag,
      title: transitLegs.map((l) => l.routeName).join(' + ') || 'Walking',
    };
  });
}
