import { haversineDistanceM } from './routingEngine';

const MIN_FALLBACK_SPEED_KMH = 15;
const PASSED_STOP_TOLERANCE_M = 60;

function extractLatLng(point) {
  if (!point) return null;
  if (Array.isArray(point)) {
    return { lat: Number(point[0]), lng: Number(point[1]) };
  }
  const lat = point.lat ?? point.latitude;
  const lng = point.lng ?? point.longitude;
  if (lat == null || lng == null) return null;
  return { lat: Number(lat), lng: Number(lng) };
}

/**
 * Projects point P onto segment AB in local equirectangular meters
 * so snapping works accurately over city-scale distances.
 */
function projectPointOnSegment(p, a, b) {
  const cosLat = Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  const toXY = (pt) => ({
    x: (pt.lng - a.lng) * 111320 * cosLat,
    y: (pt.lat - a.lat) * 110540,
  });

  const P = toXY(p);
  const A = { x: 0, y: 0 };
  const B = toXY(b);

  const dx = B.x - A.x;
  const dy = B.y - A.y;
  const lenSq = dx * dx + dy * dy;

  let t = 0;
  if (lenSq > 0) {
    t = Math.max(0, Math.min(1, (P.x * dx + P.y * dy) / lenSq));
  }

  const projLat = a.lat + t * (b.lat - a.lat);
  const projLng = a.lng + t * (b.lng - a.lng);
  const distToSegmentM = haversineDistanceM(p.lat, p.lng, projLat, projLng);

  return {
    t,
    snapped: { lat: projLat, lng: projLng },
    distToSegmentM,
  };
}

/**
 * Estimates bus arrival time at a selected boarding stop by snapping the
 * bus position to the ordered route polyline and smoothing recent speeds.
 *
 * @param {Object} params
 * @param {Object|Array} params.busPosition - Current bus {lat, lng} or [lat, lng]
 * @param {number[]} params.speedHistory - Recent speed readings in km/h
 * @param {Array} params.routeStops - Ordered array of stops along the route
 * @param {string|Object} params.selectedStop - Stop ID or stop object
 * @returns {{ minutesAway: number|null, distanceMetersAway: number, confidence: 'high'|'medium'|'low', passedStop: boolean, effectiveSpeedKmh: number, snappedPosition: {lat: number, lng: number}|null }}
 */
export function calculateStopEta({
  busPosition,
  speedHistory = [],
  routeStops = [],
  selectedStop,
}) {
  const busPt = extractLatLng(busPosition);
  if (!busPt || routeStops.length < 2) {
    return {
      minutesAway: null,
      distanceMetersAway: 0,
      confidence: 'low',
      passedStop: false,
      effectiveSpeedKmh: MIN_FALLBACK_SPEED_KMH,
      snappedPosition: busPt,
    };
  }

  const normalizedStops = routeStops
    .map((s) => ({
      ...s,
      coordsObj: extractLatLng(s.coords || s),
    }))
    .filter((s) => s.coordsObj);

  if (normalizedStops.length < 2) {
    return {
      minutesAway: null,
      distanceMetersAway: 0,
      confidence: 'low',
      passedStop: false,
      effectiveSpeedKmh: MIN_FALLBACK_SPEED_KMH,
      snappedPosition: busPt,
    };
  }

  // Build cumulative distances along route stops
  const cumulativeStopDistM = [0];
  for (let i = 0; i < normalizedStops.length - 1; i += 1) {
    const segDist = haversineDistanceM(
      normalizedStops[i].coordsObj.lat,
      normalizedStops[i].coordsObj.lng,
      normalizedStops[i + 1].coordsObj.lat,
      normalizedStops[i + 1].coordsObj.lng
    );
    cumulativeStopDistM.push(cumulativeStopDistM[i] + segDist);
  }

  // Snap bus position to nearest segment on the route polyline
  let bestSnap = {
    segIndex: 0,
    t: 0,
    distToSegmentM: Infinity,
    snapped: normalizedStops[0].coordsObj,
  };

  for (let i = 0; i < normalizedStops.length - 1; i += 1) {
    const proj = projectPointOnSegment(
      busPt,
      normalizedStops[i].coordsObj,
      normalizedStops[i + 1].coordsObj
    );
    if (proj.distToSegmentM < bestSnap.distToSegmentM) {
      bestSnap = {
        segIndex: i,
        t: proj.t,
        distToSegmentM: proj.distToSegmentM,
        snapped: proj.snapped,
      };
    }
  }

  const segLengthM =
    cumulativeStopDistM[bestSnap.segIndex + 1] - cumulativeStopDistM[bestSnap.segIndex];
  const busRouteDistM = cumulativeStopDistM[bestSnap.segIndex] + bestSnap.t * segLengthM;

  // Locate selected stop along the ordered route
  const targetId = typeof selectedStop === 'string' ? selectedStop : selectedStop?.id;
  let targetStopIdx = normalizedStops.findIndex((s) => s.id === targetId);
  if (targetStopIdx === -1 && selectedStop?.name) {
    targetStopIdx = normalizedStops.findIndex(
      (s) => s.name.toLowerCase() === selectedStop.name.toLowerCase()
    );
  }
  if (targetStopIdx === -1) targetStopIdx = 0;

  const stopRouteDistM = cumulativeStopDistM[targetStopIdx];
  const rawRemainingM = stopRouteDistM - busRouteDistM;

  // Check if the bus has already passed the selected stop
  if (rawRemainingM < -PASSED_STOP_TOLERANCE_M) {
    return {
      minutesAway: null,
      distanceMetersAway: Math.abs(Math.round(rawRemainingM)),
      confidence: bestSnap.distToSegmentM < 300 ? 'high' : 'medium',
      passedStop: true,
      effectiveSpeedKmh: MIN_FALLBACK_SPEED_KMH,
      snappedPosition: bestSnap.snapped,
    };
  }

  const distanceMetersAway = Math.max(0, Math.round(rawRemainingM));

  // Smooth speed from last up to 5 samples; use minimum fallback if stopped or missing
  const recentValidSpeeds = speedHistory
    .slice(-5)
    .filter((spd) => typeof spd === 'number' && !Number.isNaN(spd) && spd >= 0);

  let avgSpeedKmh = MIN_FALLBACK_SPEED_KMH;
  if (recentValidSpeeds.length > 0) {
    const mean = recentValidSpeeds.reduce((sum, s) => sum + s, 0) / recentValidSpeeds.length;
    avgSpeedKmh = mean >= 5 ? mean : MIN_FALLBACK_SPEED_KMH;
  }

  const minutesAway =
    distanceMetersAway <= 60
      ? 0
      : Math.max(1, Math.round((distanceMetersAway / 1000 / avgSpeedKmh) * 60));

  let confidence = 'low';
  if (
    recentValidSpeeds.length >= 3 &&
    bestSnap.distToSegmentM <= 200 &&
    recentValidSpeeds[recentValidSpeeds.length - 1] >= 5
  ) {
    confidence = 'high';
  } else if (
    recentValidSpeeds.length >= 1 &&
    bestSnap.distToSegmentM <= 500 &&
    recentValidSpeeds.some((s) => s >= 5)
  ) {
    confidence = 'medium';
  }

  return {
    minutesAway,
    distanceMetersAway,
    confidence,
    passedStop: false,
    effectiveSpeedKmh: Math.round(avgSpeedKmh),
    snappedPosition: bestSnap.snapped,
  };
}
