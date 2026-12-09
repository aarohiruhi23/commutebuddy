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

    // Mark bus active via secure RPC before starting GPS watch (admin falls back to RLS-allowed direct update)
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

        // Throttle: at most every 5 seconds
        if (lastSentAtRef.current > 0 && elapsed < MIN_SEND_INTERVAL_MS) {
          return;
        }

        // Only send if position changed meaningfully (>=15m) or 15s elapsed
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
    <div className="min-h-screen flex flex-col bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PublicNavbar />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline mb-2"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to CommuteBuddy</span>
            </Link>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
              Driver GPS Sharing
            </h1>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Broadcast live bus coordinates to commuters tracking this route.
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold border ${
              isSupabaseConfigured
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                : 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800'
            }`}
          >
            <Radio className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{isSupabaseConfigured ? 'Supabase Live' : 'Demo mode'}</span>
          </span>
        </div>

        {/* Background tracking warning */}
        <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle
            className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="text-xs sm:text-sm text-amber-900 dark:text-amber-200 space-y-1">
            <p className="font-semibold">
              Browsers cannot reliably track location when the screen is off or the app is in the
              background.
            </p>
            <p className="text-amber-800 dark:text-amber-300">
              Keep this page open and visible on your device while sharing live bus telemetry.
            </p>
          </div>
        </div>

        {!isSupabaseConfigured ? (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-orange-600 dark:text-orange-400">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Demo mode — Supabase not configured
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Driver GPS broadcasting requires a Supabase project. Add{' '}
              <code className="font-mono-tabular text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                VITE_SUPABASE_URL
              </code>{' '}
              and{' '}
              <code className="font-mono-tabular text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                VITE_SUPABASE_ANON_KEY
              </code>{' '}
              to your environment and run{' '}
              <code className="font-mono-tabular text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                supabase/schema.sql
              </code>{' '}
              in the Supabase SQL Editor.
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Meanwhile, the passenger{' '}
              <Link
                to="/track"
                className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
              >
                Live Bus Tracking
              </Link>{' '}
              screen continues running smoothly in Demo mode.
            </p>
          </section>
        ) : authLoading ? (
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 flex items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-300">
            <Loader2 className="w-5 h-5 animate-spin text-blue-600" aria-hidden="true" />
            <span>Checking Supabase driver session...</span>
          </div>
        ) : !session ? (
          /* Supabase Driver Sign-In */
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 sm:p-8 max-w-md mx-auto w-full">
            <h2 className="font-display text-xl font-bold text-slate-900 dark:text-white">
              Driver Sign In
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Sign in with your Supabase driver account to access your assigned buses.
            </p>

            <form onSubmit={handleDriverSignIn} className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="driver-email"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
                >
                  Driver Email
                </label>
                <input
                  id="driver-email"
                  type="email"
                  value={loginForm.email}
                  onChange={(e) => setLoginForm((p) => ({ ...p, email: e.target.value }))}
                  placeholder="driver@example.com"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              <div>
                <label
                  htmlFor="driver-password"
                  className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
                >
                  Password
                </label>
                <input
                  id="driver-password"
                  type="password"
                  value={loginForm.password}
                  onChange={(e) => setLoginForm((p) => ({ ...p, password: e.target.value }))}
                  placeholder="Enter password"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                />
              </div>

              {authError && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">{authError}</p>
              )}

              <button
                type="submit"
                disabled={signingIn}
                className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors"
              >
                {signingIn && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                <span>{signingIn ? 'Signing in...' : 'Sign In as Driver'}</span>
              </button>
            </form>
          </section>
        ) : driverRole && driverRole !== 'driver' && driverRole !== 'admin' ? (
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center gap-2.5 text-orange-600 dark:text-orange-400">
              <ShieldAlert className="w-5 h-5" aria-hidden="true" />
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Driver or Admin Role Required
              </h2>
            </div>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Your account ({session.user.email}) currently has the <strong>{driverRole}</strong>{' '}
              role. An administrator must assign the{' '}
              <code className="font-mono-tabular text-xs bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded">
                driver
              </code>{' '}
              role to your profile before you can broadcast live bus GPS coordinates.
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/dashboard"
                className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center"
              >
                Back to Dashboard
              </Link>
              <button
                type="button"
                onClick={handleDriverSignOut}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>
          </section>
        ) : (
          /* Authenticated Driver Sharing Console */
          <section className="space-y-5">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Signed in ({driverRole || 'driver'})
                </p>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {session.user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={handleDriverSignOut}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
              {/* Assigned Bus Selector */}
              <div>
                <label
                  htmlFor="driver-bus-select"
                  className="block text-sm font-semibold text-slate-700 dark:text-slate-200 mb-1.5"
                >
                  Assigned Bus
                </label>
                {busesLoading ? (
                  <p className="text-sm text-slate-500">Loading assigned buses...</p>
                ) : busLoadError ? (
                  <p className="text-sm text-red-600 dark:text-red-400">{busLoadError}</p>
                ) : buses.length === 0 ? (
                  <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-600 dark:text-slate-300">
                    No buses are currently assigned to your user ID (
                    <code className="font-mono-tabular text-xs">{session.user.id}</code>). Assign
                    this ID to <code className="font-mono-tabular text-xs">buses.driver_id</code> in
                    the Supabase dashboard.
                  </div>
                ) : (
                  <div className="relative">
                    <Bus
                      className="w-4 h-4 text-blue-600 dark:text-blue-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <select
                      id="driver-bus-select"
                      value={selectedBusId}
                      disabled={isSharing}
                      onChange={(e) => setSelectedBusId(e.target.value)}
                      className="w-full min-h-[46px] pl-10 pr-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium text-slate-900 dark:text-white disabled:opacity-60"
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
                <label className="flex items-start gap-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={safetyConsent}
                    onChange={(e) => {
                      setSafetyConsent(e.target.checked);
                      if (e.target.checked) setGpsError('');
                    }}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                  />
                  <span>
                    I confirm the phone is safely mounted and I will not touch it while driving. I
                    agree to broadcast this bus&apos;s live GPS coordinates to commuters until I
                    stop sharing.
                  </span>
                </label>
              )}

              {/* Big Start / Stop Button */}
              <button
                type="button"
                disabled={!selectedBusId || (!isSharing && !safetyConsent)}
                onClick={isSharing ? stopSharing : startSharing}
                className={`w-full min-h-[56px] px-6 py-3.5 rounded-2xl font-display font-bold text-base inline-flex items-center justify-center gap-2.5 transition-colors disabled:opacity-50 ${
                  isSharing
                    ? 'bg-orange-600 hover:bg-orange-700 text-white'
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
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
                <p className="text-xs text-center text-slate-600 dark:text-slate-300 flex items-center justify-center gap-1.5">
                  {wakeLockActive && (
                    <CheckCircle2
                      className="w-3.5 h-3.5 text-emerald-600 shrink-0"
                      aria-hidden="true"
                    />
                  )}
                  <span>{wakeLockNote}</span>
                </p>
              )}

              {gpsError && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-3.5 text-xs sm:text-sm text-red-700 dark:text-red-300">
                  {gpsError}
                </div>
              )}

              {/* Telemetry Readout Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Coordinates</p>
                  <p className="mt-1 font-mono-tabular text-xs font-semibold text-slate-900 dark:text-white">
                    {coords ? `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}` : '—'}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">GPS Accuracy</p>
                  <p className="mt-1 font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
                    {accuracy != null ? `±${accuracy} m` : '—'}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Last Sent</p>
                  <p className="mt-1 font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
                    {lastSentTime}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Updates Sent</p>
                  <p className="mt-1 font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
                    {updatesSent}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  {connectionStatus.includes('Offline') ? (
                    <WifiOff className="w-4 h-4 text-orange-600" aria-hidden="true" />
                  ) : (
                    <Wifi className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                  )}
                  <span>Connection: {connectionStatus}</span>
                </span>
                <span>Throttle: 5s min · 15m move or 15s heartbeat</span>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
