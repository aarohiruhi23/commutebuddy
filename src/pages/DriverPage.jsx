import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Bus,
  CheckCircle2,
  Loader2,
  LogOut,
  Navigation,
  Radio,
  ShieldAlert,
  Square,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { Badge, Button, Card, Input } from '../components/ui';
import { BRAND } from '../config/brand';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { fetchUserProfile } from '../services/accountService';
import { haversineDistanceM } from '../services/routingEngine';

const MIN_SEND_INTERVAL_MS = 5000;
const FORCE_HEARTBEAT_MS = 15000;
const MIN_DISTANCE_CHANGE_M = 15;

export default function DriverPage() {
  const [session, setSession] = useState(null);
  const [authLoading, setAuthLoading] = useState(isSupabaseConfigured);
  const [driverRole, setDriverRole] = useState(null);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Driver buses
  const [buses, setBuses] = useState([]);
  const [busesLoading, setBusesLoading] = useState(false);
  const [selectedBusId, setSelectedBusId] = useState('');
  const [busLoadError, setBusLoadError] = useState('');

  // Sharing state & telemetry
  const [isSharing, setIsSharing] = useState(false);
  const [coords, setCoords] = useState(null);
  const [accuracy, setAccuracy] = useState(null);
  const [lastSentTime, setLastSentTime] = useState('—');
  const [updatesSent, setUpdatesSent] = useState(0);
  const [connectionStatus, setConnectionStatus] = useState('Idle');
  const [gpsError, setGpsError] = useState('');
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const [wakeLockNote, setWakeLockNote] = useState('');
  const [safetyConsent, setSafetyConsent] = useState(false);

  // Refs for geolocation throttling & offline retry queue
  const watchIdRef = useRef(null);
  const lastSentAtRef = useRef(0);
  const lastSentCoordsRef = useRef(null);
  const pendingPayloadRef = useRef(null);
  const wakeLockRef = useRef(null);
  const isSendingRef = useRef(false);
  const isSharingRef = useRef(false);

  // Check existing Supabase session
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthLoading(false);
      return undefined;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data?.session || null);
      setAuthLoading(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession || null);
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, []);

  // Load profile role & buses assigned to authenticated driver/admin
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase || !session?.user?.id) {
      setBuses([]);
      setDriverRole(null);
      return undefined;
    }

    let active = true;
    async function fetchDriverData() {
      setBusesLoading(true);
      setBusLoadError('');

      try {
        const profile = await fetchUserProfile(session.user.id);
        if (!active) return;
        const resolvedRole = profile?.role || 'commuter';
        setDriverRole(resolvedRole);

        if (resolvedRole !== 'driver' && resolvedRole !== 'admin') {
          setBuses([]);
          setBusesLoading(false);
          return;
        }

        let query = supabase
          .from('buses')
          .select('id, bus_number, operator, is_active')
          .order('bus_number');
        if (resolvedRole !== 'admin') {
          query = query.eq('driver_id', session.user.id);
        }

        const { data, error } = await query;
        if (!active) return;
        if (error) {
          setBusLoadError(error.message || 'Unable to load assigned buses.');
        } else {
          setBuses(data || []);
          if (data && data.length > 0) {
            setSelectedBusId((prev) => prev || data[0].id);
          }
        }
      } catch (err) {
        if (active) {
          setBusLoadError(err.message || 'Unable to verify driver role.');
        }
      } finally {
        if (active) setBusesLoading(false);
      }
    }

    fetchDriverData();
    return () => {
      active = false;
    };
  }, [session?.user?.id]);

  // Acquire / release Screen Wake Lock
  const acquireWakeLock = useCallback(async () => {
    if (!('wakeLock' in navigator)) {
      setWakeLockActive(false);
      setWakeLockNote('Screen Wake Lock not supported on this browser; please keep screen awake.');
      return;
    }
    try {
      const lock = await navigator.wakeLock.request('screen');
      wakeLockRef.current = lock;
      setWakeLockActive(true);
      setWakeLockNote('Screen Wake Lock active — keep this page open while driving.');
      lock.addEventListener('release', () => {
        setWakeLockActive(false);
      });
    } catch {
      setWakeLockActive(false);
      setWakeLockNote('Could not lock screen awake automatically; keep this page open.');
    }
  }, []);

  const releaseWakeLock = useCallback(async () => {
    if (wakeLockRef.current) {
      try {
        await wakeLockRef.current.release();
      } catch {
        // Ignore release errors
      }
      wakeLockRef.current = null;
    }
    setWakeLockActive(false);
    setWakeLockNote('');
  }, []);

  // Re-acquire Wake Lock if driver returns to tab while sharing
  useEffect(() => {
    const handleVisibility = () => {
      if (document.visibilityState === 'visible' && isSharingRef.current) {
        acquireWakeLock();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, [acquireWakeLock]);

  // Send payload to Supabase (bus_locations + latest_bus_locations)
  const transmitLocation = useCallback(async (payload) => {
    if (!supabase || isSendingRef.current) return;

    if (!navigator.onLine) {
      pendingPayloadRef.current = payload;
      setConnectionStatus('Offline (latest fix queued)');
      return;
    }

    isSendingRef.current = true;
    setConnectionStatus('Sending...');

    try {
      const { error: insertErr } = await supabase.from('bus_locations').insert(payload);
      if (insertErr) throw insertErr;

      const { error: upsertErr } = await supabase
        .from('latest_bus_locations')
        .upsert(payload, { onConflict: 'bus_id' });
      if (upsertErr) throw upsertErr;

      pendingPayloadRef.current = null;
      lastSentAtRef.current = Date.now();
      lastSentCoordsRef.current = { lat: payload.latitude, lng: payload.longitude };
      setUpdatesSent((c) => c + 1);
      setLastSentTime(
        new Date(payload.recorded_at).toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
      setConnectionStatus('Connected · Live');
      setGpsError('');
    } catch (err) {
      pendingPayloadRef.current = payload;
      const offline = !navigator.onLine || /fetch|network/i.test(err.message || '');
      setConnectionStatus(offline ? 'Offline (queued for retry)' : 'Sync error');
      setGpsError(
        offline
          ? 'Network disconnected. Latest GPS fix is queued and will send when back online.'
          : err.message || 'Failed to upload GPS fix to Supabase.'
      );
    } finally {
      isSendingRef.current = false;
    }
  }, []);

  // Retry queued payload automatically when browser returns online
  useEffect(() => {
    const handleOnline = () => {
      if (pendingPayloadRef.current && isSharingRef.current) {
        transmitLocation(pendingPayloadRef.current);
      }
    };
    const handleOffline = () => {
      if (isSharingRef.current) {
        setConnectionStatus('Offline (queued)');
      }
    };
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [transmitLocation]);

  const stopSharing = useCallback(async () => {
    isSharingRef.current = false;
    setIsSharing(false);
    setConnectionStatus('Stopped');

    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }

    await releaseWakeLock();

    if (supabase && selectedBusId) {
      const { error: rpcErr } = await supabase.rpc('set_bus_active_status', {
        p_bus_id: selectedBusId,
        p_is_active: false,
      });
      if (rpcErr && driverRole === 'admin') {
        await supabase.from('buses').update({ is_active: false }).eq('id', selectedBusId);
      }
    }
  }, [releaseWakeLock, selectedBusId, driverRole]);

  // Clean up watcher & wake lock on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      if (wakeLockRef.current) {
        wakeLockRef.current.release().catch(() => {});
      }
    };
  }, []);

  const startSharing = async () => {
    if (!selectedBusId || !supabase) return;
    if (!safetyConsent) {
      setGpsError('Please confirm the safety & live GPS sharing agreement before starting.');
      return;
    }
    setGpsError('');

    if (!navigator.geolocation) {
      setGpsError('Geolocation is not supported by this browser.');
      return;
    }

    let { error: activeErr } = await supabase.rpc('set_bus_active_status', {
      p_bus_id: selectedBusId,
      p_is_active: true,
    });

    if (activeErr && driverRole === 'admin') {
      const directRes = await supabase
        .from('buses')
        .update({ is_active: true })
        .eq('id', selectedBusId);
      activeErr = directRes.error;
    }

    if (activeErr) {
      setGpsError(activeErr.message || 'Could not activate bus status.');
      return;
    }

    isSharingRef.current = true;
    setIsSharing(true);
    setConnectionStatus('Waiting for GPS...');
    lastSentAtRef.current = 0;
    lastSentCoordsRef.current = null;

    await acquireWakeLock();

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const { latitude, longitude, speed, heading, accuracy: acc } = position.coords;
        setCoords({ lat: latitude, lng: longitude });
        setAccuracy(acc != null ? Math.round(acc) : null);

        const now = Date.now();
        const elapsed = now - lastSentAtRef.current;

        if (lastSentAtRef.current > 0 && elapsed < MIN_SEND_INTERVAL_MS) {
          return;
        }

        const distMoved = lastSentCoordsRef.current
          ? haversineDistanceM(
              lastSentCoordsRef.current.lat,
              lastSentCoordsRef.current.lng,
              latitude,
              longitude
            )
          : Infinity;

        if (
          lastSentAtRef.current > 0 &&
          distMoved < MIN_DISTANCE_CHANGE_M &&
          elapsed < FORCE_HEARTBEAT_MS
        ) {
          return;
        }

        const speedKmh =
          speed != null && !Number.isNaN(speed) ? Number((speed * 3.6).toFixed(1)) : null;

        const payload = {
          bus_id: selectedBusId,
          latitude,
          longitude,
          speed: speedKmh,
          heading: heading != null && !Number.isNaN(heading) ? Math.round(heading) : null,
          accuracy: acc != null ? Math.round(acc) : null,
          recorded_at: new Date().toISOString(),
        };

        transmitLocation(payload);
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setGpsError(
            'GPS permission denied. Please enable location permissions in your browser settings and try again.'
          );
          stopSharing();
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setGpsError('GPS position unavailable. Move to an open area with clear sky view.');
          setConnectionStatus('GPS unavailable');
        } else {
          setGpsError('GPS signal timed out. Still trying to acquire location...');
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 2000,
        timeout: 10000,
      }
    );
  };

  const handleDriverSignIn = async (event) => {
    event.preventDefault();
    if (!supabase) return;
    setAuthError('');

    if (!loginForm.email.trim() || !loginForm.password) {
      setAuthError('Please enter your Supabase driver email and password.');
      return;
    }

    setSigningIn(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: loginForm.email.trim(),
      password: loginForm.password,
    });
    setSigningIn(false);

    if (error) {
      setAuthError(error.message || 'Invalid driver credentials.');
    }
  };

  const handleDriverSignOut = async () => {
    if (isSharing) {
      await stopSharing();
    }
    if (supabase) {
      await supabase.auth.signOut();
    }
    setSession(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0B0912] text-[#F5F0FF] cb-ambient-glow">
      <PublicNavbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C084FC] hover:text-[#F5F0FF] mb-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to {BRAND.name}</span>
            </Link>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F0FF] tracking-tight">
              Driver GPS Sharing
            </h1>
            <p className="mt-1 text-sm text-[#F5F0FF]/70">
              Broadcast live bus coordinates to commuters tracking this route.
            </p>
          </div>

          <Badge
            variant={isSupabaseConfigured ? 'solid' : 'muted'}
            icon={<Radio className="w-3.5 h-3.5" aria-hidden="true" />}
          >
            {isSupabaseConfigured ? 'Supabase Live' : 'Demo mode'}
          </Badge>
        </div>

        {/* Background tracking warning */}
        <div className="bg-[#1A1527] border border-[#C084FC]/50 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-5 h-5 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
          <div className="text-xs sm:text-sm text-[#F5F0FF] space-y-1">
            <p className="font-semibold">
              Browsers cannot reliably track location when the screen is off or the app is in the
              background.
            </p>
            <p className="text-[#F5F0FF]/70">
              Keep this page open and visible on your device while sharing live bus telemetry.
            </p>
          </div>
        </div>

        {!isSupabaseConfigured ? (
          <Card as="section" className="space-y-4">
            <div className="flex items-center gap-2.5 text-[#C084FC]">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-[#F5F0FF]">
                Demo mode — Supabase not configured
              </h2>
            </div>
            <p className="text-sm text-[#F5F0FF]/75 leading-relaxed">
              Driver GPS broadcasting requires a Supabase project. Add{' '}
              <code className="font-mono-tabular text-xs bg-[#231C33] border border-[rgba(168,85,247,0.28)] text-[#C084FC] px-1.5 py-0.5 rounded">
                VITE_SUPABASE_URL
              </code>{' '}
              and{' '}
              <code className="font-mono-tabular text-xs bg-[#231C33] border border-[rgba(168,85,247,0.28)] text-[#C084FC] px-1.5 py-0.5 rounded">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              to your environment and run{' '}
              <code className="font-mono-tabular text-xs bg-[#231C33] border border-[rgba(168,85,247,0.28)] text-[#C084FC] px-1.5 py-0.5 rounded">
                supabase/schema.sql
              </code>{' '}
              in the Supabase SQL Editor.
            </p>
            <p className="text-sm text-[#F5F0FF]/75">
              Meanwhile, the passenger{' '}
              <Link to="/track" className="font-semibold text-[#C084FC] hover:underline">
                Live Bus Tracking
              </Link>{' '}
              screen continues running smoothly in Demo mode.
            </p>
          </Card>
        ) : authLoading ? (
          <Card className="p-8 flex items-center justify-center gap-3 text-sm text-[#F5F0FF]/75">
            <Loader2 className="w-5 h-5 animate-spin text-[#C084FC]" aria-hidden="true" />
            <span>Checking Supabase driver session...</span>
          </Card>
        ) : !session ? (
          /* Supabase Driver Sign-In */
          <Card as="section" variant="elevated" className="p-6 sm:p-8 max-w-md mx-auto w-full">
            <h2 className="font-display text-xl font-bold text-[#F5F0FF]">Driver Sign In</h2>
            <p className="mt-1 text-sm text-[#F5F0FF]/70">
              Sign in with your Supabase driver account to access your assigned buses.
            </p>

            <form onSubmit={handleDriverSignIn} className="mt-5 space-y-4">
              <Input
                id="driver-email"
                label="Driver Email"
                type="email"
                value={loginForm.email}
                onChange={(e) => setLoginForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="driver@example.com"
              />

              <Input
                id="driver-password"
                label="Password"
                type="password"
                value={loginForm.password}
                onChange={(e) => setLoginForm((p) => ({ ...p, password: e.target.value }))}
                placeholder="Enter password"
              />

              {authError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#C084FC]/60 bg-[#231C33] px-3 py-2 text-xs font-medium text-[#F5F0FF]"
                >
                  {authError}
                </p>
              )}

              <Button type="submit" variant="primary" fullWidth loading={signingIn}>
                {signingIn ? 'Signing in...' : 'Sign In as Driver'}
              </Button>
            </form>
          </Card>
        ) : driverRole && driverRole !== 'driver' && driverRole !== 'admin' ? (
          <Card as="section" className="space-y-4 border-2 border-[#C084FC]">
            <div className="flex items-center gap-2.5 text-[#C084FC]">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-[#F5F0FF]">
                Driver or Admin Role Required
              </h2>
            </div>
            <p className="text-sm text-[#F5F0FF]/75">
              Your account ({session.user.email}) currently has the <strong>{driverRole}</strong>{' '}
              role. An administrator must assign the{' '}
              <code className="font-mono-tabular text-xs bg-[#231C33] border border-[rgba(168,85,247,0.28)] px-1.5 py-0.5 rounded text-[#C084FC]">
                driver
              </code>{' '}
              role to your profile before you can broadcast live bus GPS coordinates.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/dashboard"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-xs sm:text-sm font-bold inline-flex items-center"
              >
                Back to Dashboard
              </Link>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleDriverSignOut}
                leftIcon={<LogOut className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Sign Out
              </Button>
            </div>
          </Card>
        ) : (
          /* Authenticated Driver Sharing Console */
          <section className="space-y-5">
            <Card className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-[#C084FC] font-medium">
                  Signed in ({driverRole || 'driver'})
                </p>
                <p className="text-sm font-semibold text-[#F5F0FF]">{session.user.email}</p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={handleDriverSignOut}
                leftIcon={<LogOut className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Sign Out
              </Button>
            </Card>

            <Card variant="elevated" className="space-y-5">
              {/* Assigned Bus Selector */}
              <div>
                <label
                  htmlFor="driver-bus-select"
                  className="block text-sm font-semibold text-[#F5F0FF] mb-1.5"
                >
                  Assigned Bus
                </label>
                {busesLoading ? (
                  <p className="text-sm text-[#F5F0FF]/65">Loading assigned buses...</p>
                ) : busLoadError ? (
                  <p role="alert" className="text-sm text-[#C084FC]">
                    {busLoadError}
                  </p>
                ) : buses.length === 0 ? (
                  <div className="rounded-xl bg-[#0B0912]/70 border border-[rgba(168,85,247,0.22)] p-4 text-sm text-[#F5F0FF]/75">
                    No buses are currently assigned to your user ID (
                    <code className="font-mono-tabular text-xs text-[#C084FC]">
                      {session.user.id}
                    </code>
                    ). Assign this ID to{' '}
                    <code className="font-mono-tabular text-xs text-[#C084FC]">
                      buses.driver_id
                    </code>{' '}
                    in the Supabase dashboard.
                  </div>
                ) : (
                  <div className="relative">
                    <Bus
                      className="w-4 h-4 text-[#C084FC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <select
                      id="driver-bus-select"
                      value={selectedBusId}
                      disabled={isSharing}
                      onChange={(e) => setSelectedBusId(e.target.value)}
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl border border-[rgba(168,85,247,0.28)] bg-[#0B0912] text-sm font-medium text-[#F5F0FF] disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#A855F7]/70"
                    >
                      {buses.map((bus) => (
                        <option key={bus.id} value={bus.id}>
                          {bus.bus_number} {bus.operator ? `· ${bus.operator}` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Safety & Live GPS Consent Gate */}
              {!isSharing && (
                <label className="flex items-start gap-3 rounded-xl bg-[#0B0912]/70 border border-[rgba(168,85,247,0.24)] p-3.5 text-xs text-[#F5F0FF]/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={safetyConsent}
                    onChange={(e) => {
                      setSafetyConsent(e.target.checked);
                      if (e.target.checked) setGpsError('');
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-[rgba(168,85,247,0.45)] accent-[#A855F7]"
                  />
                  <span>
                    I confirm the phone is safely mounted and I will not touch it while driving. I
                    agree to broadcast this bus&apos;s live GPS coordinates to commuters until I
                    stop sharing.
                  </span>
                </label>
              )}

              {/* Big One-Handed Centered Start / Stop Button */}
              <button
                type="button"
                disabled={!selectedBusId || (!isSharing && !safetyConsent)}
                onClick={isSharing ? stopSharing : startSharing}
                className={`w-full min-h-[58px] px-6 py-4 rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-2.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                  isSharing
                    ? 'bg-[#231C33] border-2 border-[#C084FC] text-[#F5F0FF] shadow-[0_0_28px_-4px_rgba(168,85,247,0.65)] hover:bg-[#A855F7]/20'
                    : 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] shadow-[0_12px_32px_-8px_rgba(168,85,247,0.65)] hover:brightness-110'
                }`}
              >
                {isSharing ? (
                  <>
                    <Square className="w-5 h-5 fill-current" aria-hidden="true" />
                    <span>Stop sharing</span>
                  </>
                ) : (
                  <>
                    <Navigation className="w-5 h-5" aria-hidden="true" />
                    <span>Start sharing location</span>
                  </>
                )}
              </button>

              {wakeLockNote && (
                <p className="text-xs text-center text-[#F5F0FF]/75 flex items-center justify-center gap-1.5">
                  {wakeLockActive && (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-[#C084FC] shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>{wakeLockNote}</span>
                </p>
              )}

              {gpsError && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#231C33] border-2 border-[#C084FC] p-3.5 text-xs sm:text-sm text-[#F5F0FF]"
                >
                  {gpsError}
                </div>
              )}

              {/* Telemetry Readout Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="rounded-xl bg-[#0B0912]/70 border border-[rgba(168,85,247,0.2)] p-3.5">
                  <p className="text-xs text-[#F5F0FF]/60">Coordinates</p>
                  <p className="mt-1 font-mono-tabular text-xs font-semibold text-[#F5F0FF]">
                    {coords ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : '—'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#0B0912]/70 border border-[rgba(168,85,247,0.2)] p-3.5">
                  <p className="text-xs text-[#F5F0FF]/60">GPS Accuracy</p>
                  <p className="mt-1 font-mono-tabular text-sm font-semibold text-[#F5F0FF]">
                    {accuracy != null ? `±${accuracy} m` : '—'}
                  </p>
                </div>

                <div className="rounded-xl bg-[#0B0912]/70 border border-[rgba(168,85,247,0.2)] p-3.5">
                  <p className="text-xs text-[#F5F0FF]/60">Last Sent</p>
                  <p className="mt-1 font-mono-tabular text-sm font-semibold text-[#F5F0FF]">
                    {lastSentTime}
                  </p>
                </div>

                <div className="rounded-xl bg-[#0B0912]/70 border border-[rgba(168,85,247,0.2)] p-3.5">
                  <p className="text-xs text-[#F5F0FF]/60">Updates Sent</p>
                  <p className="mt-1 font-mono-tabular text-sm font-semibold text-[#F5F0FF]">
                    {updatesSent}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[rgba(168,85,247,0.16)] text-xs text-[#F5F0FF]/70">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  {connectionStatus.includes('Offline') ? (
                    <WifiOff className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                  ) : (
                    <Wifi className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                  )}
                  <span>Connection: {connectionStatus}</span>
                </span>
                <span>Throttle: 5s min · 15m move or 15s heartbeat</span>
              </div>
            </Card>
          </section>
        )}
      </main>
    </div>
  );
}
