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
  Moon,
  Plus,
  Radio,
  ShieldCheck,
  Smartphone,
  Trash2,
} from 'lucide-react';
import NotificationItem from '../components/NotificationItem';
import PWAInstallButton from '../components/PWAInstallButton';
import { Badge, Button, Card, EmptyState, Input, Select, Switch } from '../components/ui';
import { BRAND } from '../config/brand';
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
      <Card as="section" aria-labelledby="push-alerts-heading" className="space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-[#231C33] border border-[rgba(192,132,252,0.3)] text-[#C084FC] flex items-center justify-center shrink-0 shadow-[0_0_20px_-6px_rgba(168,85,247,0.5)]">
              <BellRing className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2
                  id="push-alerts-heading"
                  className="font-display text-lg sm:text-xl font-bold text-[#F5F0FF]"
                >
                  Automatic Bus Arrival Alerts
                </h2>
                <Badge variant={isGranted ? 'solid' : isDenied ? 'critical' : 'muted'}>
                  {isUnsupported
                    ? 'Unsupported'
                    : isGranted
                      ? hasSubscription
                        ? 'Push Active'
                        : 'Browser Alerts On'
                      : isDenied
                        ? 'Blocked in Browser'
                        : 'Not Enabled Yet'}
                </Badge>
              </div>
              <p className="mt-1.5 text-sm text-[#F5F0FF]/70 leading-relaxed max-w-2xl">
                Get automatic alerts 15 minutes and 5 minutes before your bus arrives at your
                stop—even when {BRAND.name} is closed in the background.
              </p>
            </div>
          </div>

          <PWAInstallButton />
        </div>

        {/* Permission state-specific guidance & controls */}
        {isUnsupported ? (
          <div className="rounded-xl bg-[#1A1527] border border-dashed border-[rgba(168,85,247,0.3)] p-4 text-sm text-[#F5F0FF]/75 flex items-start gap-3">
            <Info className="w-5 h-5 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-semibold text-[#F5F0FF]">
                Web Push is not supported in this browser
              </p>
              <p className="mt-0.5 text-xs sm:text-sm text-[#F5F0FF]/70">
                You will still receive live in-app notifications below while {BRAND.name} is open.
              </p>
            </div>
          </div>
        ) : isDenied ? (
          <div className="rounded-xl bg-[#231C33] border-2 border-[#C084FC] p-4 text-xs sm:text-sm text-[#F5F0FF] space-y-2 shadow-[0_0_24px_-8px_rgba(168,85,247,0.6)]">
            <p className="font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-[#C084FC] shrink-0" aria-hidden="true" />
              <span>Notifications are currently blocked by your browser</span>
            </p>
            <p className="text-[#F5F0FF]/80 leading-relaxed">
              To re-enable alerts: click the lock/site-settings icon in your browser&apos;s address
              bar, change <strong>Notifications</strong> from Block to <strong>Allow</strong>, and
              reload this page. (On Safari iOS/macOS, open Settings → Websites → Notifications.)
            </p>
          </div>
        ) : !isGranted ? (
          <div className="rounded-xl bg-[#1A1527] border border-[rgba(168,85,247,0.34)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-2.5 text-xs sm:text-sm text-[#F5F0FF]/80">
              <ShieldCheck className="w-5 h-5 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#F5F0FF]">Why we ask for permission</p>
                <p className="mt-0.5 text-[#F5F0FF]/70">
                  Only bus arrival, delay, and service alerts are sent—no spam. You can turn them
                  off anytime.
                </p>
              </div>
            </div>

            <Button
              type="button"
              variant="primary"
              loading={pushBusy}
              onClick={handleEnableAlerts}
              leftIcon={<Bell className="w-4 h-4" aria-hidden="true" />}
              className="whitespace-nowrap shrink-0"
            >
              Enable Alerts
            </Button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#1A1527] border border-[#A855F7]/50 p-4 shadow-[0_0_24px_-10px_rgba(168,85,247,0.45)]">
            <div className="text-xs sm:text-sm text-[#F5F0FF]">
              <p className="font-semibold">
                {hasSubscription && pushEnv.isSupabaseConfigured
                  ? 'Background Web Push active on this device'
                  : 'Notification permission granted on this device'}
              </p>
              <p className="text-[#F5F0FF]/70 mt-0.5">
                {!pushEnv.hasVapidKey || !pushEnv.isSupabaseConfigured
                  ? 'Running in Demo mode — configure VITE_VAPID_PUBLIC_KEY & Supabase for background push.'
                  : 'Push alerts are delivered via Service Worker even when the tab is closed.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="primary"
                onClick={handleSendTestAlert}
                leftIcon={<BellRing className="w-4 h-4" aria-hidden="true" />}
              >
                Send Test Alert
              </Button>

              <Button
                type="button"
                size="sm"
                variant="secondary"
                loading={pushBusy}
                onClick={handleDisableAlerts}
                leftIcon={<BellOff className="w-4 h-4" aria-hidden="true" />}
              >
                Disable Alerts
              </Button>
            </div>
          </div>
        )}

        {/* iPhone / iOS Home Screen note */}
        <div className="rounded-xl bg-[#0B0912]/70 border border-[rgba(168,85,247,0.18)] p-3.5 flex items-start gap-2.5 text-xs text-[#F5F0FF]/70">
          <Smartphone className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <strong className="text-[#F5F0FF]">iPhone users:</strong> Push notifications on iOS only
            work when {BRAND.name} is added to your Home Screen as an installed web app (iOS 16.4+).
            Tap Share → Add to Home Screen in Safari.
          </p>
        </div>

        {/* Optional Supabase account connection banner when live Supabase is configured */}
        {isSupabaseConfigured && !supabaseSession && (
          <form
            onSubmit={handleSupabaseSignIn}
            className="rounded-xl border border-[rgba(168,85,247,0.25)] bg-[#1A1527]/70 p-4 space-y-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F0FF]">
              <Radio className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <span>Connect Supabase Account to sync push subscriptions &amp; alert schedules</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <Input
                type="email"
                placeholder="Supabase email"
                value={supaForm.email}
                onChange={(e) => setSupaForm((p) => ({ ...p, email: e.target.value }))}
              />
              <Input
                type="password"
                placeholder="Password"
                value={supaForm.password}
                onChange={(e) => setSupaForm((p) => ({ ...p, password: e.target.value }))}
              />
              <Button type="submit" variant="secondary" loading={supaAuthBusy}>
                {supaAuthBusy ? 'Connecting...' : 'Sync Account'}
              </Button>
            </div>
            {supaAuthMsg && <p className="text-xs text-[#C084FC]">{supaAuthMsg}</p>}
          </form>
        )}

        {pushFeedback && <p className="text-xs font-medium text-[#C084FC]">{pushFeedback}</p>}
        {pushError && (
          <p
            role="alert"
            className="rounded-xl border border-[#C084FC]/60 bg-[#231C33] px-3.5 py-2 text-xs font-medium text-[#F5F0FF]"
          >
            {pushError}
          </p>
        )}
      </Card>

      {/* 2. Scheduled Bus Alerts (tracked_trips) */}
      <section aria-labelledby="scheduled-alerts-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3
              id="scheduled-alerts-heading"
              className="font-display text-lg sm:text-xl font-bold text-[#F5F0FF]"
            >
              Scheduled Bus Alerts
            </h3>
            <p className="mt-0.5 text-sm text-[#F5F0FF]/65">
              Automatically watch your regular buses during your commute window.
            </p>
          </div>
          <Button
            type="button"
            size="sm"
            variant={showAddTrip ? 'secondary' : 'primary'}
            onClick={() => setShowAddTrip((v) => !v)}
            leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
          >
            {showAddTrip ? 'Cancel' : 'Add Bus Alert'}
          </Button>
        </div>

        {showAddTrip && (
          <Card variant="elevated" as="form" onSubmit={handleCreateTrip} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                id="trip-bus"
                label="Bus Route"
                value={newTrip.busId}
                onChange={(e) => setNewTrip((p) => ({ ...p, busId: e.target.value }))}
              >
                {dbBuses.map((bus) => (
                  <option key={bus.id} value={bus.id}>
                    {bus.bus_number}
                  </option>
                ))}
              </Select>

              <Select
                id="trip-stop"
                label="Boarding Stop"
                value={newTrip.stopId}
                onChange={(e) => setNewTrip((p) => ({ ...p, stopId: e.target.value }))}
              >
                {dbStops.map((stop) => (
                  <option key={stop.id} value={stop.id}>
                    {stop.name}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <span className="block text-xs font-semibold uppercase tracking-wider text-[#F5F0FF]/70 mb-2">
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
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                        selected
                          ? 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] border-[#C084FC] text-[#0B0912] font-bold'
                          : 'bg-[#120F1C] border-[rgba(168,85,247,0.24)] text-[#F5F0FF]/80 hover:border-[#C084FC]/60'
                      }`}
                    >
                      {item.short}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <Input
                id="trip-start"
                label="Alert Window Start"
                type="time"
                value={newTrip.windowStart}
                onChange={(e) => setNewTrip((p) => ({ ...p, windowStart: e.target.value }))}
              />
              <Input
                id="trip-end"
                label="Alert Window End"
                type="time"
                value={newTrip.windowEnd}
                onChange={(e) => setNewTrip((p) => ({ ...p, windowEnd: e.target.value }))}
              />
            </div>

            {tripError && (
              <p
                role="alert"
                className="rounded-xl border border-[#C084FC]/60 bg-[#231C33] px-3.5 py-2 text-xs font-medium text-[#F5F0FF]"
              >
                {tripError}
              </p>
            )}

            <Button type="submit" variant="primary">
              Save Bus Alert
            </Button>
          </Card>
        )}

        <Card padding="p-0" className="divide-y divide-[rgba(168,85,247,0.14)] overflow-hidden">
          {trackedTrips.length > 0 ? (
            trackedTrips.map((trip) => {
              const dayNames = weekdayLabels
                .filter((d) => trip.activeDays.includes(d.day))
                .map((d) => d.short)
                .join(', ');
              return (
                <div
                  key={trip.id}
                  className="p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 hover:bg-[#1A1527]/50 transition-colors"
                >
                  <div className="space-y-1 min-w-0">
                    <p className="text-sm sm:text-base font-semibold text-[#F5F0FF]">
                      {trip.busNumber} at {trip.stopName}
                    </p>
                    <p className="text-xs text-[#F5F0FF]/65 flex flex-wrap items-center gap-3">
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                        <span>{dayNames || 'No days selected'}</span>
                      </span>
                      <span className="inline-flex items-center gap-1 font-mono-tabular">
                        <Clock className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                        <span>
                          {trip.windowStart} – {trip.windowEnd}
                        </span>
                      </span>
                    </p>
                  </div>

                  <div className="flex items-center gap-3">
                    <Switch
                      checked={trip.isActive}
                      onChange={() => toggleTrackedTrip(trip.id)}
                      ariaLabel={`Toggle alert for ${trip.busNumber} at ${trip.stopName}`}
                    />

                    <button
                      type="button"
                      onClick={() => removeTrackedTrip(trip.id)}
                      aria-label={`Delete alert for ${trip.busNumber}`}
                      className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl border border-[rgba(168,85,247,0.22)] bg-[#1A1527] text-[#F5F0FF]/65 hover:text-[#F5F0FF] hover:border-[#C084FC] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="p-6 text-center text-sm text-[#F5F0FF]/65">
              No scheduled bus alerts yet. Add one above to get notified automatically before your
              bus arrives.
            </div>
          )}
        </Card>
      </section>

      {/* 3. Notifications Feed */}
      <section aria-labelledby="notifications-feed-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="notifications-feed-heading"
              className="font-display text-2xl font-bold text-[#F5F0FF]"
            >
              Notifications
            </h2>
            <p className="mt-0.5 text-sm text-[#F5F0FF]/65">
              {unreadCount > 0
                ? `${unreadCount} unread bus alerts`
                : 'You are all caught up on commute alerts'}
            </p>
          </div>

          {notifications.length > 0 && (
            <div className="flex items-center gap-2">
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={markAllNotificationsRead}
                disabled={unreadCount === 0}
                leftIcon={<CheckCheck className="w-4 h-4" aria-hidden="true" />}
              >
                Mark all read
              </Button>
              {!supabaseSession && (
                <Button
                  type="button"
                  size="sm"
                  variant="danger"
                  onClick={clearAllNotifications}
                  leftIcon={<Trash2 className="w-4 h-4" aria-hidden="true" />}
                >
                  Clear all
                </Button>
              )}
            </div>
          )}
        </div>

        <Card padding="p-0" className="overflow-hidden divide-y divide-[rgba(168,85,247,0.14)]">
          {notifications.length > 0 ? (
            notifications.map((item) => (
              <NotificationItem
                key={item.id}
                notification={item}
                onMarkRead={markNotificationRead}
              />
            ))
          ) : (
            <EmptyState
              icon={<BellOff className="w-6 h-6" aria-hidden="true" />}
              title="No notifications right now"
              description="When Bus 56 approaches your stop or experiences a delay, alerts will appear here."
              className="border-0 rounded-none"
            />
          )}
        </Card>
      </section>

      {/* 4. Alert Settings & Quiet Hours */}
      <section aria-labelledby="alert-settings-heading" className="space-y-4">
        <div>
          <h3
            id="alert-settings-heading"
            className="font-display text-lg sm:text-xl font-bold text-[#F5F0FF]"
          >
            Alert Settings &amp; Quiet Hours
          </h3>
          <p className="mt-0.5 text-sm text-[#F5F0FF]/65">
            Choose which bus arrival alerts to receive and when to pause notifications.
          </p>
        </div>

        <Card padding="p-0" className="divide-y divide-[rgba(168,85,247,0.14)] overflow-hidden">
          {alertSettingItems.map((setting) => {
            const enabled = Boolean(notificationPrefs[setting.key]);
            return (
              <div key={setting.key} className="p-4 sm:p-5">
                <Switch
                  checked={enabled}
                  onChange={() => toggleNotificationPref(setting.key)}
                  label={setting.label}
                  description={setting.description}
                  ariaLabel={setting.label}
                />
              </div>
            );
          })}

          {/* Quiet Hours */}
          <form onSubmit={handleSaveQuietHours} className="p-4 sm:p-5 space-y-3 bg-[#1A1527]/40">
            <div className="flex items-center gap-2">
              <Moon className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <p className="text-sm font-semibold text-[#F5F0FF]">Quiet Hours</p>
            </div>
            <p className="text-xs sm:text-sm text-[#F5F0FF]/65">
              Pause push notifications automatically during this time window.
            </p>
            <div className="flex flex-wrap items-end gap-3">
              <Input
                id="quiet-start"
                label="From"
                type="time"
                value={quietDraft.start}
                onChange={(e) => setQuietDraft((p) => ({ ...p, start: e.target.value }))}
              />
              <Input
                id="quiet-end"
                label="To"
                type="time"
                value={quietDraft.end}
                onChange={(e) => setQuietDraft((p) => ({ ...p, end: e.target.value }))}
              />
              <Button type="submit" variant="primary" size="sm" className="min-h-[44px]">
                Save Quiet Hours
              </Button>
              {(quietDraft.start || quietDraft.end) && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleClearQuietHours}
                  className="min-h-[44px]"
                >
                  Clear
                </Button>
              )}
            </div>
            {quietSavedMsg && <p className="text-xs font-medium text-[#C084FC]">{quietSavedMsg}</p>}
          </form>
        </Card>
      </section>
    </div>
  );
}
