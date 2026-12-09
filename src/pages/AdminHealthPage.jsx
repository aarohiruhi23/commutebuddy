import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  BellRing,
  Bus,
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquareHeart,
  RefreshCw,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getMonitoringConfigStatus, getRecentClientErrors } from '../lib/monitoring';
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient';

function formatElapsed(isoString) {
  if (!isoString) return 'No GPS yet';
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(isoString).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const mins = Math.floor(diffSec / 60);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  return `${hrs}h ago`;
}

export default function AdminHealthPage() {
  const { isDemoMode, dbBuses, trackedTrips } = useApp();
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [busHealth, setBusHealth] = useState([]);
  const [activeAlertCount, setActiveAlertCount] = useState(0);
  const [recentFeedback, setRecentFeedback] = useState([]);
  const [clientErrors, setClientErrors] = useState(() => getRecentClientErrors());

  const monitoringStatus = getMonitoringConfigStatus();

  const loadHealth = useCallback(async () => {
    setLoading(true);
    setErrorMsg('');
    setClientErrors(getRecentClientErrors());

    if (!isSupabaseConfigured || !supabase || isDemoMode) {
      setBusHealth(
        dbBuses.map((b, i) => ({
          id: b.id,
          busNumber: b.bus_number,
          operator: b.operator || 'State / City Transit',
          isActive: i === 0,
          lastGpsAt: i === 0 ? new Date(Date.now() - 8000).toISOString() : null,
          speed: i === 0 ? 21 : null,
          accuracy: i === 0 ? 12 : null,
        }))
      );
      setActiveAlertCount(trackedTrips.filter((t) => t.isActive).length);
      setRecentFeedback([]);
      setLoading(false);
      return;
    }

    try {
      const [busesRes, latestRes, tripsCountRes, feedbackRes] = await Promise.all([
        supabase.from('buses').select('id, bus_number, operator, is_active').order('bus_number'),
        supabase.from('latest_bus_locations').select('bus_id, speed, accuracy, recorded_at'),
        supabase
          .from('tracked_trips')
          .select('id', { count: 'exact', head: true })
          .eq('is_active', true),
        supabase
          .from('feedback')
          .select('id, eta_accuracy_rating, notification_usefulness_rating, bugs_found, created_at')
          .order('created_at', { ascending: false })
          .limit(8),
      ]);

      if (busesRes.error) throw busesRes.error;

      const latestMap = new Map((latestRes.data || []).map((row) => [row.bus_id, row]));
      const merged = (busesRes.data || []).map((bus) => {
        const latest = latestMap.get(bus.id);
        return {
          id: bus.id,
          busNumber: bus.bus_number,
          operator: bus.operator || 'Transit Operator',
          isActive: Boolean(bus.is_active),
          lastGpsAt: latest?.recorded_at || null,
          speed: latest?.speed ?? null,
          accuracy: latest?.accuracy ?? null,
        };
      });

      setBusHealth(merged);
      setActiveAlertCount(tripsCountRes.count ?? 0);
      setRecentFeedback(feedbackRes.data || []);
    } catch (err) {
      setErrorMsg(err.message || 'Unable to load system health metrics.');
    } finally {
      setLoading(false);
    }
  }, [dbBuses, isDemoMode, trackedTrips]);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  const activeBusesCount = busHealth.filter((b) => b.isActive).length;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline mb-1"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Admin Console</span>
          </Link>
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
            <Activity className="w-4 h-4" aria-hidden="true" />
            <span>System &amp; Fleet Health</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white">
            Pilot Health Dashboard
          </h2>
        </div>

        <button
          type="button"
          onClick={loadHealth}
          disabled={loading}
          className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-medium inline-flex items-center gap-1.5"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-4 text-sm text-red-700 dark:text-red-300">
          {errorMsg}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <Bus className="w-4 h-4 text-blue-600 dark:text-blue-400" aria-hidden="true" />
            <span>Active Buses</span>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {activeBusesCount} / {busHealth.length}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <BellRing
              className="w-4 h-4 text-emerald-600 dark:text-emerald-400"
              aria-hidden="true"
            />
            <span>Active Scheduled Alerts</span>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {activeAlertCount}
          </p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
            <AlertTriangle
              className="w-4 h-4 text-orange-600 dark:text-orange-400"
              aria-hidden="true"
            />
            <span>Client Errors (Session)</span>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
            {clientErrors.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Sentry: {monitoringStatus.sentryEnabled ? 'Enabled' : 'Inactive (no DSN)'}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 flex items-center justify-center gap-3 text-sm text-slate-600 dark:text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-blue-600" aria-hidden="true" />
          <span>Checking bus GPS heartbeats...</span>
        </div>
      ) : (
        <>
          {/* Bus GPS Freshness */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Bus GPS Freshness
            </h3>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
              {busHealth.map((bus) => {
                const ageSec = bus.lastGpsAt
                  ? Math.floor((Date.now() - new Date(bus.lastGpsAt).getTime()) / 1000)
                  : Infinity;
                const stale = bus.isActive && ageSec > 120;
                return (
                  <div
                    key={bus.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900 dark:text-white">
                        {bus.busNumber}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{bus.operator}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md font-semibold border ${
                          !bus.isActive
                            ? 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'
                            : stale
                              ? 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/40 dark:text-orange-300 dark:border-orange-800'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
                        }`}
                      >
                        {bus.isActive ? (stale ? 'Signal stale' : 'Live') : 'Off duty'}
                      </span>
                      <span className="font-mono-tabular text-slate-600 dark:text-slate-300 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                        {formatElapsed(bus.lastGpsAt)}
                      </span>
                      {bus.accuracy != null && (
                        <span className="font-mono-tabular text-slate-500">±{bus.accuracy} m</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Recent Client & Edge Errors */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Recent Monitoring Events (PII-Scrubbed)
            </h3>
            {clientErrors.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>No client runtime errors recorded in this session.</span>
              </div>
            ) : (
              <ul className="space-y-2 text-xs font-mono-tabular">
                {clientErrors.map((err) => (
                  <li
                    key={err.id}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
                  >
                    <p className="font-semibold text-red-600 dark:text-red-400">{err.message}</p>
                    <p className="mt-1 text-slate-500">{err.timestamp}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Recent Pilot Feedback */}
          <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquareHeart
                className="w-4 h-4 text-blue-600 dark:text-blue-400"
                aria-hidden="true"
              />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Recent Pilot Feedback
              </h3>
            </div>
            {recentFeedback.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No pilot feedback rows recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                {recentFeedback.map((fb) => (
                  <div key={fb.id} className="p-4 space-y-1">
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
                      <span>ETA: {fb.eta_accuracy_rating}/5</span>
                      <span>Alerts: {fb.notification_usefulness_rating}/5</span>
                      <span className="text-slate-400 font-normal">
                        {new Date(fb.created_at).toLocaleString()}
                      </span>
                    </div>
                    {fb.bugs_found && (
                      <p className="text-xs text-slate-700 dark:text-slate-200">{fb.bugs_found}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
