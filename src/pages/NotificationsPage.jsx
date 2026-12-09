import { useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  BellOff,
  BellRing,
  Calendar,
  CheckCheck,
  Clock,
  Info,
  Loader2,
  Moon,
  Plus,
  Radio,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import NotificationItem from '../components/NotificationItem';
import PWAInstallButton from '../components/PWAInstallButton';
import { useApp } from '../context/AppContext';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';
import { sendTestNotificationViaEdge } from '../services/accountService';
import {
  disablePushNotifications,
  enablePushNotifications,
  getExistingPushSubscription,
  getPushEnvironmentStatus,
  showLocalBusNotification,
} from '../services/pushService';

const alertSettingItems = [
  {
    key: 'before15',
    label: '15 minutes before arrival',
    description: 'Early reminder so you can wrap up and head out to the stop.',
  },
  {
    key: 'before5',
    label: '5 minutes before arrival',
    description: 'Final heads-up right before your bus reaches your boarding point.',
  },
  {
    key: 'busApproaching',
    label: 'Bus approaching alert',
    description: 'Triggered when your tracked bus enters a 500 m radius of your stop.',
  },
  {
    key: 'delayAlerts',
    label: 'Delay alerts',
    description: 'Get notified if traffic or signal delays slow down your bus.',
  },
  {
    key: 'trackingUnavailable',
    label: 'Tracking unavailable alerts',
    description: 'Let me know when live GPS signal drops for more than 2 minutes.',
  },
];

const weekdayLabels = [
  { day: 1, short: 'Mon' },
  { day: 2, short: 'Tue' },
  { day: 3, short: 'Wed' },
  { day: 4, short: 'Thu' },
  { day: 5, short: 'Fri' },
  { day: 6, short: 'Sat' },
  { day: 0, short: 'Sun' },
];

export default function NotificationsPage() {
  const {
    isDemoMode,
    emailVerified,
    supabaseSession,
    dbBuses,
    dbStops,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    clearAllNotifications,
    addLocalNotification,
    notificationPrefs,
    toggleNotificationPref,
    quietHours,
    updateQuietHours,
    trackedTrips,
    addTrackedTrip,
    toggleTrackedTrip,
    removeTrackedTrip,
    updatePreferences,
  } = useApp();

  // Browser Web Push permission & subscription state (checked passively on mount, NEVER prompts automatically)
  const [pushEnv, setPushEnv] = useState(() => getPushEnvironmentStatus());
  const [hasSubscription, setHasSubscription] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushFeedback, setPushFeedback] = useState('');
  const [pushError, setPushError] = useState('');

  // Optional Supabase sign-in for syncing RLS push_subscriptions & tracked_trips when configured
  const [supaForm, setSupaForm] = useState({ email: '', password: '' });
  const [supaAuthBusy, setSupaAuthBusy] = useState(false);
  const [supaAuthMsg, setSupaAuthMsg] = useState('');

  // Tracked trip creation form
  const [showAddTrip, setShowAddTrip] = useState(false);
  const [newTrip, setNewTrip] = useState({
    busId: dbBuses[0]?.id || '56000000-0000-4000-8000-000000000056',
    stopId: dbStops[0]?.id || 'stop_1',
    activeDays: [1, 2, 3, 4, 5],
    windowStart: '07:30',
    windowEnd: '09:30',
  });
  const [tripError, setTripError] = useState('');

  // Quiet hours local draft
  const [quietDraft, setQuietDraft] = useState(quietHours);
  const [quietSavedMsg, setQuietSavedMsg] = useState('');

  useEffect(() => {
    setQuietDraft(quietHours);
  }, [quietHours]);

  useEffect(() => {
    setNewTrip((prev) => ({
      ...prev,
      busId: dbBuses.some((b) => b.id === prev.busId) ? prev.busId : dbBuses[0]?.id || prev.busId,
      stopId: dbStops.some((s) => s.id === prev.stopId)
        ? prev.stopId
        : dbStops[0]?.id || prev.stopId,
    }));
  }, [dbBuses, dbStops]);

  useEffect(() => {
    let active = true;
    setPushEnv(getPushEnvironmentStatus());
    getExistingPushSubscription().then((sub) => {
      if (active) setHasSubscription(Boolean(sub));
    });
    return () => {
      active = false;
    };
  }, []);

  const refreshPushState = async () => {
    const nextEnv = getPushEnvironmentStatus();
    setPushEnv(nextEnv);
    const sub = await getExistingPushSubscription();
    setHasSubscription(Boolean(sub));
    updatePreferences({ pushPermission: nextEnv.permission === 'granted' });
  };

  // Triggered ONLY on explicit user click of "Enable Alerts"
  const handleEnableAlerts = async () => {
    setPushBusy(true);
    setPushError('');
    setPushFeedback('');
    try {
      const result = await enablePushNotifications({
        userId: supabaseSession?.user?.id,
      });
      await refreshPushState();
      if (!result.ok) {
        setPushError(result.reason || 'Could not enable notifications.');
      } else if (result.savedToSupabase) {
        setPushFeedback('Push alerts enabled and registered for background delivery.');
      } else {
        setPushFeedback(
          'Browser alerts enabled. You can preview live Service Worker notifications below.'
        );
      }
    } catch (err) {
      setPushError(err.message || 'Failed to subscribe to browser push notifications.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisableAlerts = async () => {
    setPushBusy(true);
    setPushError('');
    setPushFeedback('');
    try {
      await disablePushNotifications({ userId: supabaseSession?.user?.id });
      await refreshPushState();
      setPushFeedback('Push alerts disabled and device subscription removed.');
    } catch (err) {
      setPushError(err.message || 'Failed to unsubscribe from push alerts.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendTestAlert = async () => {
    setPushError('');
    setPushFeedback('');
    try {
      if (!isDemoMode && supabaseSession?.access_token) {
        if (!emailVerified) {
          throw new Error('Verify your email address before sending server push alerts.');
        }
        await sendTestNotificationViaEdge(supabaseSession.access_token, {
          busNumber: dbBuses[0]?.bus_number || 'Bus 56',
          stopName: dbStops[0]?.name || 'Salkia School Road',
        });
        setPushFeedback('Server-verified test notification sent and logged.');
      }

      if (window.Notification?.permission === 'granted') {
        await showLocalBusNotification({
          title: 'Bus 56 is 5 mins away',
          body: 'Head to Salkia School Road — Bus 56 is approaching.',
          url: '/track',
        });
      }

      if (isDemoMode) {
        addLocalNotification({
          type: 'minutes_5',
          title: 'Bus 56 is 5 mins away',
          message: 'Test alert delivered via Service Worker for Salkia School Road.',
          busNumber: 'Bus 56',
          stopName: 'Salkia School Road',
        });
        setPushFeedback('Test notification sent via Service Worker.');
      }
    } catch (err) {
      setPushError(err.message || 'Could not display test notification.');
    }
  };

  const handleSupabaseSignIn = async (event) => {
    event.preventDefault();
    if (!supabase || !supaForm.email.trim() || !supaForm.password) return;
    setSupaAuthBusy(true);
    setSupaAuthMsg('');
    const { error } = await supabase.auth.signInWithPassword({
      email: supaForm.email.trim(),
      password: supaForm.password,
    });
    setSupaAuthBusy(false);
    if (error) {
      setSupaAuthMsg(error.message || 'Sign in failed.');
    } else {
      setSupaAuthMsg('Connected to Supabase account.');
    }
  };

  const toggleNewTripDay = (dayNum) => {
    setNewTrip((prev) => {
      const exists = prev.activeDays.includes(dayNum);
      return {
        ...prev,
        activeDays: exists
          ? prev.activeDays.filter((d) => d !== dayNum)
          : [...prev.activeDays, dayNum],
      };
    });
  };

  const handleCreateTrip = async (event) => {
    event.preventDefault();
    setTripError('');
    if (newTrip.activeDays.length === 0) {
      setTripError('Select at least one day of the week.');
      return;
    }
    const chosenBus = dbBuses.find((b) => b.id === newTrip.busId) || dbBuses[0];
    const chosenStop = dbStops.find((s) => s.id === newTrip.stopId) || dbStops[0];

    if (!chosenBus?.id || !chosenStop?.id) {
      setTripError('Bus routes and stops are still loading. Please try again in a moment.');
      return;
    }

    try {
      await addTrackedTrip({
        busId: chosenBus.id,
        stopId: chosenStop.id,
        busNumber: chosenBus.bus_number,
        stopName: chosenStop.name,
        activeDays: newTrip.activeDays,
        windowStart: newTrip.windowStart,
        windowEnd: newTrip.windowEnd,
      });
      setShowAddTrip(false);
    } catch (err) {
      setTripError(err.message || 'Unable to save scheduled alert.');
    }
  };

  const handleSaveQuietHours = async (event) => {
    event.preventDefault();
    await updateQuietHours(quietDraft);
    setQuietSavedMsg('Quiet hours updated.');
    setTimeout(() => setQuietSavedMsg(''), 2500);
  };

  const handleClearQuietHours = async () => {
    const empty = { start: '', end: '' };
    setQuietDraft(empty);
    await updateQuietHours(empty);
    setQuietSavedMsg('Quiet hours cleared.');
    setTimeout(() => setQuietSavedMsg(''), 2500);
  };

  const isGranted = pushEnv.permission === 'granted';
  const isDenied = pushEnv.permission === 'denied';
  const isUnsupported = !pushEnv.isSupported;

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* 1. Smart Push Alerts & PWA Install Card */}
      <section
        aria-labelledby="push-alerts-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2
                  id="push-alerts-heading"
                  className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white"
                >
                  Automatic Bus Arrival Alerts
                </h2>
                <span
                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
                    isGranted
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800'
                      : isDenied
                        ? 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800'
                        : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'
                  }`}
                >
                  {isUnsupported
                    ? 'Unsupported'
                    : isGranted
                      ? hasSubscription
                        ? 'Push Active'
                        : 'Browser Alerts On'
                      : isDenied
                        ? 'Blocked in Browser'
                        : 'Not Enabled Yet'}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                Get automatic alerts 15 minutes and 5 minutes before your bus arrives at your
                stop—even when CommuteBuddy is closed in the background.
              </p>
            </div>
          </div>

          <PWAInstallButton />
        </div>

        {/* Permission state-specific guidance & controls */}
        {isUnsupported ? (
          <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 text-sm text-slate-600 dark:text-slate-300 flex items-start gap-3">
            <Info className="w-5 h-5 text-slate-500 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-slate-900 dark:text-white">
                Web Push is not supported in this browser
              </p>
              <p className="mt-0.5 text-xs sm:text-sm">
                You will still receive live in-app notifications below while CommuteBuddy is open.
              </p>
            </div>
          </div>
        ) : isDenied ? (
          <div className="rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 p-4 text-xs sm:text-sm text-orange-900 dark:text-orange-200 space-y-2">
            <p className="font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Notifications are currently blocked by your browser</span>
            </p>
            <p className="text-orange-800 dark:text-orange-300 leading-relaxed">
              To re-enable alerts: click the lock/site-settings icon in your browser&apos;s address
              bar, change <strong>Notifications</strong> from Block to <strong>Allow</strong>, and
              reload this page. (On Safari iOS/macOS, open Settings → Websites → Notifications.)
            </p>
          </div>
        ) : !isGranted ? (
          <div className="rounded-xl bg-blue-50/70 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-slate-700 dark:text-slate-200">
              <ShieldCheck
                className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold text-slate-900 dark:text-white">
                  Why we ask for permission
                </p>
                <p className="mt-0.5 text-slate-600 dark:text-slate-300">
                  Only bus arrival, delay, and service alerts are sent—no spam. You can turn them
                  off anytime.
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={pushBusy}
              onClick={handleEnableAlerts}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0"
            >
              {pushBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <Bell className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Enable Alerts</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900 p-4">
            <div className="text-xs sm:text-sm text-emerald-900 dark:text-emerald-200">
              <p className="font-semibold">
                {hasSubscription && pushEnv.isSupabaseConfigured
                  ? 'Background Web Push active on this device'
                  : 'Notification permission granted on this device'}
              </p>
              <p className="text-emerald-800 dark:text-emerald-300 mt-0.5">
                {!pushEnv.hasVapidKey || !pushEnv.isSupabaseConfigured
                  ? 'Running in Demo mode — configure VITE_VAPID_PUBLIC_KEY & Supabase for background push.'
                  : 'Push alerts are delivered via Service Worker even when the tab is closed.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSendTestAlert}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
              >
                <BellRing className="w-4 h-4" aria-hidden="true" />
                <span>Send Test Alert</span>
              </button>

              <button
                type="button"
                disabled={pushBusy}
                onClick={handleDisableAlerts}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <BellOff className="w-4 h-4" aria-hidden="true" />
                <span>Disable Alerts</span>
              </button>
            </div>
          </div>
        )}

        {/* iPhone / iOS Home Screen note */}
        <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5 flex items-start gap-2.5 text-xs text-slate-600 dark:text-slate-300">
          <Smartphone
            className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p>
            <strong className="text-slate-800 dark:text-slate-100">iPhone users:</strong> Push
            notifications on iOS only work when CommuteBuddy is added to your Home Screen as an
            installed web app (iOS 16.4+). Tap Share → Add to Home Screen in Safari.
          </p>
        </div>

        {/* Optional Supabase account connection banner when live Supabase is configured */}
        {isSupabaseConfigured && !supabaseSession && (
          <form
            onSubmit={handleSupabaseSignIn}
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
              <Radio className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <span>Connect Supabase Account to sync push subscriptions &amp; alert schedules</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <input
                type="email"
                placeholder="Supabase email"
                value={supaForm.email}
                onChange={(e) => setSupaForm((p) => ({ ...p, email: e.target.value }))}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
              />
              <input
                type="password"
                placeholder="Password"
                value={supaForm.password}
                onChange={(e) => setSupaForm((p) => ({ ...p, password: e.target.value }))}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm"
              />
              <button
                type="submit"
                disabled={supaAuthBusy}
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 text-white text-xs sm:text-sm font-semibold"
              >
                {supaAuthBusy ? 'Connecting...' : 'Sync Account'}
              </button>
            </div>
            {supaAuthMsg && (
              <p className="text-xs text-slate-600 dark:text-slate-300">{supaAuthMsg}</p>
            )}
          </form>
        )}

        {pushFeedback && (
          <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
            {pushFeedback}
          </p>
        )}
        {pushError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{pushError}</p>
        )}
      </section>

      {/* 2. Scheduled Bus Alerts (tracked_trips) */}
      <section aria-labelledby="scheduled-alerts-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3
              id="scheduled-alerts-heading"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              Scheduled Bus Alerts
            </h3>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              Automatically watch your regular buses during your commute window.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddTrip((v) => !v)}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>{showAddTrip ? 'Cancel' : 'Add Bus Alert'}</span>
          </button>
        </div>

        {showAddTrip && (
          <form
            onSubmit={handleCreateTrip}
            className="bg-white dark:bg-slate-900 border border-blue-200 dark:border-blue-900 rounded-2xl p-5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="trip-bus"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Bus Route
                </label>
                <select
                  id="trip-bus"
                  value={newTrip.busId}
                  onChange={(e) => setNewTrip((p) => ({ ...p, busId: e.target.value }))}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  {dbBuses.map((bus) => (
                    <option key={bus.id} value={bus.id}>
                      {bus.bus_number}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="trip-stop"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Boarding Stop
                </label>
                <select
                  id="trip-stop"
                  value={newTrip.stopId}
                  onChange={(e) => setNewTrip((p) => ({ ...p, stopId: e.target.value }))}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                >
                  {dbStops.map((stop) => (
                    <option key={stop.id} value={stop.id}>
                      {stop.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-2">
                Active Days
              </span>
              <div className="flex flex-wrap gap-2">
                {weekdayLabels.map((item) => {
                  const selected = newTrip.activeDays.includes(item.day);
                  return (
                    <button
                      key={item.day}
                      type="button"
                      onClick={() => toggleNewTripDay(item.day)}
                      aria-pressed={selected}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                        selected
                          ? 'bg-blue-600 border-blue-600 text-white'
                          : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {item.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="trip-start"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Alert Window Start
                </label>
                <input
                  id="trip-start"
                  type="time"
                  value={newTrip.windowStart}
                  onChange={(e) => setNewTrip((p) => ({ ...p, windowStart: e.target.value }))}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="trip-end"
                  className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
                >
                  Alert Window End
                </label>
                <input
                  id="trip-end"
                  type="time"
                  value={newTrip.windowEnd}
                  onChange={(e) => setNewTrip((p) => ({ ...p, windowEnd: e.target.value }))}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
            </div>

            {tripError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400">{tripError}</p>
            )}

            <button
              type="submit"
              className="min-h-[42px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              Save Bus Alert
            </button>
          </form>
        )}

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {trackedTrips.length > 0 ? (
            trackedTrips.map((trip) => {
              const dayNames = weekdayLabels
                .filter((d) => trip.activeDays.includes(d.day))
                .map((d) => d.short)
                .join(', ');
              return (
                <div
                  key={trip.id}
                  className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                      {trip.busNumber} at {trip.stopName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{dayNames || 'No days selected'}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {trip.windowStart} – {trip.windowEnd}
                        </span>
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      role="switch"
                      aria-checked={trip.isActive}
                      aria-label={`Toggle alert for ${trip.busNumber} at ${trip.stopName}`}
                      onClick={() => toggleTrackedTrip(trip.id)}
                      className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors ${
                        trip.isActive ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                          trip.isActive ? 'translate-x-5' : 'translate-x-0'
                        }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => removeTrackedTrip(trip.id)}
                      aria-label={`Delete alert for ${trip.busNumber}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-6 text-center text-sm text-slate-500 dark:text-slate-400">
              No scheduled bus alerts yet. Add one above to get notified automatically before your
              bus arrives.
            </div>
          )}
        </div>
      </section>

      {/* 3. Notifications Feed */}
      <section aria-labelledby="notifications-feed-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="notifications-feed-heading"
              className="font-display text-2xl font-bold text-slate-900 dark:text-white"
            >
              Notifications
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {unreadCount > 0
                ? `${unreadCount} unread bus alerts`
                : 'You are all caught up on commute alerts'}
            </p>
          </div>

          {notifications.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={markAllNotificationsRead}
                disabled={unreadCount === 0}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <CheckCheck className="w-4 h-4" aria-hidden="true" />
                <span>Mark all read</span>
              </button>
              {!supabaseSession && (
                <button
                  type="button"
                  onClick={clearAllNotifications}
                  className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs sm:text-sm font-medium text-red-600 dark:text-red-400 inline-flex items-center gap-1.5 transition-colors"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                  <span>Clear all</span>
                </button>
              )}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.length > 0 ? (
            notifications.map((item) => (
              <NotificationItem
                key={item.id}
                notification={item}
                onMarkRead={markNotificationRead}
              />
            ))
          ) : (
            <div className="p-10 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
                <BellOff className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                No notifications right now
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                When Bus 56 approaches your stop or experiences a delay, alerts will appear here.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* 4. Alert Settings & Quiet Hours */}
      <section aria-labelledby="alert-settings-heading" className="space-y-4">
        <div>
          <h3
            id="alert-settings-heading"
            className="font-display text-lg font-bold text-slate-900 dark:text-white"
          >
            Alert Settings &amp; Quiet Hours
          </h3>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Choose which bus arrival alerts to receive and when to pause notifications.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {alertSettingItems.map((setting) => {
            const enabled = notificationPrefs[setting.key];
            return (
              <div key={setting.key} className="flex items-center justify-between gap-4 p-4 sm:p-5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {setting.label}
                  </p>
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {setting.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={setting.label}
                  onClick={() => toggleNotificationPref(setting.key)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                    enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                      enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}

          {/* Quiet Hours */}
          <form onSubmit={handleSaveQuietHours} className="p-4 sm:p-5 space-y-3">
            <div className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Quiet Hours</p>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              Pause push notifications automatically during this time window.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <div>
                <label
                  htmlFor="quiet-start"
                  className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
                >
                  From
                </label>
                <input
                  id="quiet-start"
                  type="time"
                  value={quietDraft.start}
                  onChange={(e) => setQuietDraft((p) => ({ ...p, start: e.target.value }))}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="quiet-end"
                  className="block text-xs text-slate-500 dark:text-slate-400 mb-1"
                >
                  To
                </label>
                <input
                  id="quiet-end"
                  type="time"
                  value={quietDraft.end}
                  onChange={(e) => setQuietDraft((p) => ({ ...p, end: e.target.value }))}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                />
              </div>
              <button
                type="submit"
                className="min-h-[40px] px-4 py-1.5 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold transition-colors"
              >
                Save Quiet Hours
              </button>
              {(quietDraft.start || quietDraft.end) && (
                <button
                  type="button"
                  onClick={handleClearQuietHours}
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                >
                  Clear
                </button>
              )}
            </div>
            {quietSavedMsg && (
              <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                {quietSavedMsg}
              </p>
            )}
          </form>
        </div>
      </section>
    </div>
  );
}
