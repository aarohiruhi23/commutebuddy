/**
 * Pure Bus Alert Rules Engine (Phase 7)
 * ---------------------------------------------------------------------------
 * Mirrors the evaluation logic inside `supabase/functions/check-bus-alerts/index.ts`
 * so alert thresholds, quiet hours (including midnight wraparound), active days,
 * and daily deduplication can be unit-tested deterministically.
 */

export function toMinutes(timeStr) {
  if (!timeStr) return null;
  const parts = String(timeStr).slice(0, 5).split(':').map(Number);
  if (parts.length !== 2 || Number.isNaN(parts[0]) || Number.isNaN(parts[1])) {
    return null;
  }
  return parts[0] * 60 + parts[1];
}

export function isWithinTimeWindow(currentHHMM, start, end) {
  const cur = toMinutes(currentHHMM);
  const s = toMinutes(start);
  const e = toMinutes(end);
  if (cur === null || s === null || e === null) return false;
  if (s <= e) return cur >= s && cur <= e;
  // Wraps across midnight (e.g. 22:00 -> 06:00)
  return cur >= s || cur <= e;
}

export function buildDailyDedupKey({ userId, busId, stopId, type, tripDate }) {
  return `${userId}:${busId}:${stopId}:${type}:${tripDate}`;
}

export function evaluateBusAlertCandidates({
  trip,
  bus,
  stop,
  latestLocation,
  eta = null,
  prefs = {},
  weekday,
  currentHHMM,
  tripDate,
  nowMs = Date.now(),
  sentKeysToday = new Set(),
}) {
  if (!trip?.is_active || !bus?.is_active || !stop || !latestLocation) {
    return [];
  }

  const activeDays = trip.active_days ?? [];
  if (!activeDays.includes(weekday)) {
    return [];
  }

  if (!isWithinTimeWindow(currentHHMM, trip.alert_window_start, trip.alert_window_end)) {
    return [];
  }

  const resolvedPrefs = {
    notify_15_min: prefs.notify_15_min ?? true,
    notify_5_min: prefs.notify_5_min ?? true,
    notify_approaching: prefs.notify_approaching ?? true,
    notify_delay: prefs.notify_delay ?? true,
    notify_tracking_unavailable: prefs.notify_tracking_unavailable ?? true,
    quiet_hours_start: prefs.quiet_hours_start ?? null,
    quiet_hours_end: prefs.quiet_hours_end ?? null,
  };

  if (
    resolvedPrefs.quiet_hours_start &&
    resolvedPrefs.quiet_hours_end &&
    isWithinTimeWindow(currentHHMM, resolvedPrefs.quiet_hours_start, resolvedPrefs.quiet_hours_end)
  ) {
    return [];
  }

  const signalAgeSec = Math.max(
    0,
    Math.floor((nowMs - new Date(latestLocation.recorded_at).getTime()) / 1000)
  );

  const rawCandidates = [];

  if (signalAgeSec > 120) {
    if (resolvedPrefs.notify_tracking_unavailable) {
      rawCandidates.push({
        type: 'tracking_unavailable',
        title: `${bus.bus_number} GPS signal unavailable`,
        body: `Live GPS from ${bus.bus_number} has not updated for over 2 minutes. Check scheduled times for ${stop.name}.`,
      });
    }
  } else {
    if (
      (signalAgeSec > 45 || (latestLocation.speed !== null && latestLocation.speed < 8)) &&
      resolvedPrefs.notify_delay
    ) {
      rawCandidates.push({
        type: 'delay',
        title: `${bus.bus_number} may be delayed`,
        body: `${bus.bus_number} is moving slowly or experiencing signal delay en route to ${stop.name}.`,
      });
    }

    if (eta && !eta.passedStop) {
      if (
        (eta.distanceMetersAway <= 500 || (eta.minutesAway !== null && eta.minutesAway <= 2)) &&
        resolvedPrefs.notify_approaching
      ) {
        rawCandidates.push({
          type: 'approaching',
          title: `${bus.bus_number} is approaching ${stop.name}`,
          body: `${bus.bus_number} is ${eta.distanceMetersAway} m away and will arrive shortly.`,
        });
      } else if (eta.minutesAway !== null && eta.minutesAway <= 5 && resolvedPrefs.notify_5_min) {
        rawCandidates.push({
          type: 'minutes_5',
          title: `${bus.bus_number} is ${eta.minutesAway} mins away`,
          body: `Head to ${stop.name} — ${bus.bus_number} is about ${eta.minutesAway} minutes from your stop.`,
        });
      } else if (eta.minutesAway !== null && eta.minutesAway <= 15 && resolvedPrefs.notify_15_min) {
        rawCandidates.push({
          type: 'minutes_15',
          title: `${bus.bus_number} arrives in ~${eta.minutesAway} mins`,
          body: `Get ready for ${bus.bus_number} at ${stop.name} (${eta.distanceMetersAway} m away).`,
        });
      }
    }
  }

  return rawCandidates
    .map((candidate) => ({
      ...candidate,
      dedupKey: buildDailyDedupKey({
        userId: trip.user_id,
        busId: bus.id,
        stopId: stop.id,
        type: candidate.type,
        tripDate,
      }),
    }))
    .filter((candidate) => !sentKeysToday.has(candidate.dedupKey));
}
