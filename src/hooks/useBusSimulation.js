import { useEffect, useState } from 'react';
import { bus56PathCoords, bus56Stops } from '../data/demoData';

/**
 * Simulates live Bus 56 movement along the Salkia -> Esplanade corridor.
 * PHASE 2 INTEGRATION (Real-Time GPS & Supabase Realtime):
 * Replace interval simulation with a Supabase Realtime channel subscription or
 * WebSocket stream delivering `{ lat, lng, speedKmh, status, updatedAt }` from the bus GPS unit.
 */
export function useBusSimulation(selectedStopId = 'stop_1') {
  const [pathIndex, setPathIndex] = useState(2); // Start near Golabari / approaching Bally
  const [isPaused, setIsPaused] = useState(false);
  const [isDelayed, setIsDelayed] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(() => formatNow());

  useEffect(() => {
    if (isPaused) return undefined;

    const timer = setInterval(() => {
      setPathIndex((prev) => (prev + 1) % bus56PathCoords.length);
      setLastUpdated(formatNow());
    }, 2400);

    return () => clearInterval(timer);
  }, [isPaused]);

  const currentPosition = bus56PathCoords[pathIndex];
  const selectedStop =
    bus56Stops.find((stop) => stop.id === selectedStopId) || bus56Stops[0];

  // Compute approximate stop distance & ETA relative to selected boarding stop
  const distanceKm = calculateApproxDistanceKm(currentPosition, selectedStop.coords);
  const baseMinutes = Math.max(1, Math.round((distanceKm / 24) * 60));
  const etaMinutes = isDelayed ? baseMinutes + 6 : baseMinutes;

  // Identify nearest stop to current bus coordinates
  const nearestStop = bus56Stops.reduce((closest, stop) => {
    const dStop = calculateApproxDistanceKm(currentPosition, stop.coords);
    const dClosest = calculateApproxDistanceKm(currentPosition, closest.coords);
    return dStop < dClosest ? stop : closest;
  }, bus56Stops[0]);

  const resetSimulation = () => {
    setPathIndex(0);
    setLastUpdated(formatNow());
  };

  return {
    busNumber: 'Bus 56',
    routeTitle: 'Salkia to Esplanade',
    currentPosition,
    pathIndex,
    totalPoints: bus56PathCoords.length,
    nearestStop,
    selectedStop,
    etaMinutes,
    distanceKm: distanceKm.toFixed(1),
    status: isDelayed ? 'Delayed' : 'On time',
    isDelayed,
    setIsDelayed,
    isPaused,
    setIsPaused,
    resetSimulation,
    lastUpdated,
  };
}

function formatNow() {
  const now = new Date();
  return now.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

// Haversine approximation in km for realistic demo distance readouts
function calculateApproxDistanceKm(coordA, coordB) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(coordB[0] - coordA[0]);
  const dLng = toRad(coordB[1] - coordA[1]);
  const lat1 = toRad(coordA[0]);
  const lat2 = toRad(coordB[0]);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}
