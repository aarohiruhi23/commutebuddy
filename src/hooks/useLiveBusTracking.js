import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { bus56PathCoords, bus56Stops } from '../data/demoData';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { calculateStopEta } from '../services/etaEngine';

/**
 * Live Bus Tracking Hook (Phase 3)
 * ---------------------------------------------------------------------------
 * - When VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY are configured:
 *   Fetches the latest position from `latest_bus_locations`, subscribes to
 *   Supabase Realtime changes for that `bus_id`, automatically reconnects on
 *   connection drops, and computes route-snapped ETA via `etaEngine.js`.
 * - When env vars are missing:
 *   Runs seamlessly in Demo mode using the simulated Bus 56 from Phase 1.
 */
export function useLiveBusTracking({ busNumber = 'Bus 56', selectedStopId = 'stop_1' }) {
  const [isDemoMode] = useState(!isSupabaseConfigured);

  // Demo mode simulation state
  const [demoIndex, setDemoIndex] = useState(2);
  const [demoPaused, setDemoPaused] = useState(false);
  const [demoDelayed, setDemoDelayed] = useState(false);

  // Live / shared bus telemetry state
  const [busRecord, setBusRecord] = useState({
    id: null,
    bus_number: busNumber,
    operator: 'WBTC / Howrah–Esplanade Line',
    is_active: true,
  });
  const [stops, setStops] = useState(bus56Stops);
  const [routePath, setRoutePath] = useState(bus56PathCoords);

  const [currentPosition, setCurrentPosition] = useState(bus56PathCoords[2]);
  const [heading, setHeading] = useState(172);
  const [speedHistory, setSpeedHistory] = useState([21, 22, 20]);
  const [recordedAt, setRecordedAt] = useState(() => new Date().toISOString());
  const [secondsAgo, setSecondsAgo] = useState(0);

  // Realtime connection status
  const [isLoading, setIsLoading] = useState(!isDemoMode);
  const [isReconnecting, setIsReconnecting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const reconnectTimerRef = useRef(null);
  const channelRef = useRef(null);

  // 1-second ticker for "Last updated X seconds ago"
  useEffect(() => {
    const ticker = setInterval(() => {
      if (!recordedAt) return;
      const diffSec = Math.max(
        0,
        Math.floor((Date.now() - new Date(recordedAt).getTime()) / 1000)
      );
      setSecondsAgo(diffSec);
    }, 1000);
    return () => clearInterval(ticker);
  }, [recordedAt]);

  // DEMO MODE: simulated movement along Salkia -> Esplanade
  useEffect(() => {
    if (!isDemoMode || demoPaused) return undefined;

    const timer = setInterval(() => {
      setDemoIndex((prev) => {
        const nextIdx = (prev + 1) % bus56PathCoords.length;
        const prevPt = bus56PathCoords[prev];
        const nextPt = bus56PathCoords[nextIdx];
        const nextHeading = computeBearingDeg(prevPt, nextPt);
        const simulatedSpeed = demoDelayed ? 12 : 22;

        setCurrentPosition(nextPt);
        setHeading(nextHeading);
        setSpeedHistory((hist) => [...hist.slice(-4), simulatedSpeed]);
        setRecordedAt(new Date().toISOString());
        setSecondsAgo(0);
        return nextIdx;
      });
    }, 2400);

    return () => clearInterval(timer);
  }, [isDemoMode, demoPaused, demoDelayed]);

  // LIVE SUPABASE MODE: fetch initial data & subscribe to Realtime
  const setupLiveSubscription = useCallback(async () => {
    if (isDemoMode || !supabase) return;

    setIsLoading(true);
    setErrorMsg('');

    try {
      // Find matching bus in Supabase (fallback to first bus if exact match absent)
      let { data: busesData, error: busErr } = await supabase
        .from('buses')
        .select('id, bus_number, operator, is_active')
        .ilike('bus_number', busNumber)
        .limit(1);

      if (busErr) throw busErr;

      if (!busesData || busesData.length === 0) {
        const fallbackRes = await supabase
          .from('buses')
          .select('id, bus_number, operator, is_active')
          .limit(1);
        busesData = fallbackRes.data;
      }

      const bus = busesData?.[0];
      if (!bus) {
        setErrorMsg('No buses found in Supabase database yet. Showing fallback route.');
        setIsLoading(false);
        return;
      }

      setBusRecord(bus);

      // Load ordered stops for this bus's route
      const { data: routeData } = await supabase
        .from('bus_routes')
        .select('id, route_name')
        .eq('bus_id', bus.id)
        .limit(1);

      const routeRow = routeData?.[0];
      if (routeRow) {
        const { data: routeStopsData } = await supabase
          .from('route_stops')
          .select('stop_order, bus_stops ( id, name, latitude, longitude )')
          .eq('route_id', routeRow.id)
          .order('stop_order', { ascending: true });

        if (routeStopsData && routeStopsData.length >= 2) {
          const formattedStops = routeStopsData
            .filter((rs) => rs.bus_stops)
            .map((rs, idx) => ({
              id: rs.bus_stops.id,
              order: rs.stop_order || idx + 1,
              name: rs.bus_stops.name,
              area: routeRow.route_name,
              coords: [rs.bus_stops.latitude, rs.bus_stops.longitude],
              lat: rs.bus_stops.latitude,
              lng: rs.bus_stops.longitude,
              scheduledTime: `Stop ${rs.stop_order || idx + 1}`,
            }));
          setStops(formattedStops);
          setRoutePath(formattedStops.map((s) => s.coords));
        }
      }

      // Fetch latest known position
      const { data: latestRow } = await supabase
        .from('latest_bus_locations')
        .select('*')
        .eq('bus_id', bus.id)
        .maybeSingle();

      if (latestRow) {
        setCurrentPosition([latestRow.latitude, latestRow.longitude]);
        if (latestRow.heading != null) setHeading(latestRow.heading);
        if (latestRow.speed != null) setSpeedHistory([latestRow.speed]);
        setRecordedAt(latestRow.recorded_at);
        setSecondsAgo(
          Math.max(
            0,
            Math.floor((Date.now() - new Date(latestRow.recorded_at).getTime()) / 1000)
          )
        );
      }

      // Clean up any prior channel before subscribing
      if (channelRef.current) {
        await supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }

      const channel = supabase
        .channel(`live-bus-${bus.id}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'latest_bus_locations',
            filter: `bus_id=eq.${bus.id}`,
          },
          (payload) => {
            const row = payload.new;
            if (!row) return;
            setCurrentPosition([row.latitude, row.longitude]);
            if (row.heading != null) setHeading(row.heading);
            if (row.speed != null) {
              setSpeedHistory((hist) => [...hist.slice(-4), Number(row.speed)]);
            }
            setRecordedAt(row.recorded_at || new Date().toISOString());
            setSecondsAgo(0);
          }
        )
        .on(
          'postgres_changes',
          {
            event: 'UPDATE',
            schema: 'public',
            table: 'buses',
            filter: `id=eq.${bus.id}`,
          },
          (payload) => {
            if (payload.new) {
              setBusRecord((prev) => ({ ...prev, ...payload.new }));
            }
          }
        )
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            setIsReconnecting(false);
          } else if (
            status === 'CHANNEL_ERROR' ||
            status === 'TIMED_OUT' ||
            status === 'CLOSED'
          ) {
            setIsReconnecting(true);
            clearTimeout(reconnectTimerRef.current);
            reconnectTimerRef.current = setTimeout(() => {
              setupLiveSubscription();
            }, 3500);
          }
        });

      channelRef.current = channel;
    } catch (err) {
      setErrorMsg(err.message || 'Unable to connect to live bus tracking.');
      setIsReconnecting(true);
    } finally {
      setIsLoading(false);
    }
  }, [isDemoMode, busNumber]);

  useEffect(() => {
    if (isDemoMode) return undefined;
    setupLiveSubscription();

    return () => {
      clearTimeout(reconnectTimerRef.current);
      if (channelRef.current && supabase) {
        supabase.removeChannel(channelRef.current);
        channelRef.current = null;
      }
    };
  }, [isDemoMode, setupLiveSubscription]);

  // Selected stop resolution (supports either UUID or demo stop_1..stop_8)
  const selectedStop = useMemo(() => {
    return (
      stops.find((s) => s.id === selectedStopId) ||
      stops.find((s) => s.name === selectedStopId) ||
      stops[0]
    );
  }, [stops, selectedStopId]);

  // Status logic per Phase 3 specification
  const liveStatus = useMemo(() => {
    if (isDemoMode) {
      return demoDelayed ? 'Delayed signal' : 'Live';
    }
    if (!busRecord.is_active) {
      return 'Not operating';
    }
    if (secondsAgo <= 30) {
      return 'Live';
    }
    if (secondsAgo <= 120) {
      return 'Delayed signal';
    }
    return 'Tracking unavailable';
  }, [isDemoMode, demoDelayed, busRecord.is_active, secondsAgo]);

  // Calculate ETA via etaEngine.js
  const eta = useMemo(() => {
    return calculateStopEta({
      busPosition: currentPosition,
      speedHistory,
      routeStops: stops,
      selectedStop,
    });
  }, [currentPosition, speedHistory, stops, selectedStop]);

  const nearestStop = useMemo(() => {
    if (!currentPosition || stops.length === 0) return stops[0];
    return stops.reduce((best, s) => {
      const sCoords = s.coords || [s.lat, s.lng];
      const bCoords = best.coords || [best.lat, best.lng];
      const dS = Math.hypot(sCoords[0] - currentPosition[0], sCoords[1] - currentPosition[1]);
      const dB = Math.hypot(bCoords[0] - currentPosition[0], bCoords[1] - currentPosition[1]);
      return dS < dB ? s : best;
    }, stops[0]);
  }, [currentPosition, stops]);

  const resetDemo = () => {
    setDemoIndex(0);
    setCurrentPosition(bus56PathCoords[0]);
    setHeading(computeBearingDeg(bus56PathCoords[0], bus56PathCoords[1]));
    setRecordedAt(new Date().toISOString());
    setSecondsAgo(0);
  };

  const currentSpeedKmh =
    speedHistory.length > 0 ? speedHistory[speedHistory.length - 1] : eta.effectiveSpeedKmh;

  return {
    isDemoMode,
    isLoading,
    isReconnecting,
    errorMsg,
    busId: busRecord.id,
    busNumber: busRecord.bus_number || busNumber,
    busActive: busRecord.is_active,
    stops,
    routePath,
    currentPosition,
    heading,
    currentSpeedKmh,
    selectedStop,
    nearestStop,
    liveStatus,
    secondsAgo,
    recordedAt,
    eta,
    // Demo controls
    demoPaused,
    setDemoPaused,
    demoDelayed,
    setDemoDelayed,
    resetDemo,
  };
}

function computeBearingDeg(fromCoord, toCoord) {
  const toRad = (d) => (d * Math.PI) / 180;
  const toDeg = (r) => (r * 180) / Math.PI;
  const lat1 = toRad(fromCoord[0]);
  const lat2 = toRad(toCoord[0]);
  const dLng = toRad(toCoord[1] - fromCoord[1]);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return Math.round((toDeg(Math.atan2(y, x)) + 360) % 360);
}
