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
import { Badge, Button, Card } from '../components/ui';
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
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C084FC] hover:text-[#F5F0FF] mb-1 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Admin Console</span>
          </Link>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#C084FC]">
            <Activity className="w-4 h-4" aria-hidden="true" />
            <span>System &amp; Fleet Health</span>
          </div>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F5F0FF] tracking-tight">
            Pilot Health Dashboard
          </h2>
        </div>

        <Button
          type="button"
          size="sm"
          variant="secondary"
          onClick={loadHealth}
          disabled={loading}
          leftIcon={
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          }
        >
          Refresh
        </Button>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="rounded-xl bg-[#231C33] border-2 border-[#C084FC] p-4 text-sm text-[#F5F0FF]"
        >
          {errorMsg}
        </div>
      )}

      {/* Top KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F0FF]/65">
            <Bus className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            <span>Active Buses</span>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#F5F0FF] tabular-nums">
            {activeBusesCount} / {busHealth.length}
          </p>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F0FF]/65">
            <BellRing className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            <span>Active Scheduled Alerts</span>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#F5F0FF] tabular-nums">
            {activeAlertCount}
          </p>
        </Card>

        <Card>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#F5F0FF]/65">
            <AlertTriangle className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            <span>Client Errors (Session)</span>
          </div>
          <p className="mt-2 font-display text-3xl font-bold text-[#F5F0FF] tabular-nums">
            {clientErrors.length}
          </p>
          <p className="mt-1 text-[11px] text-[#F5F0FF]/60">
            Sentry: {monitoringStatus.sentryEnabled ? 'Enabled' : 'Inactive (no DSN)'}
          </p>
        </Card>
      </div>

      {loading ? (
        <Card className="p-10 flex items-center justify-center gap-3 text-sm text-[#F5F0FF]/75">
          <Loader2 className="w-5 h-5 animate-spin text-[#C084FC]" aria-hidden="true" />
          <span>Checking bus GPS heartbeats...</span>
        </Card>
      ) : (
        <>
          {/* Bus GPS Freshness */}
          <Card as="section" className="space-y-4">
            <h3 className="font-display text-lg font-bold text-[#F5F0FF]">Bus GPS Freshness</h3>
            <div className="divide-y divide-[rgba(168,85,247,0.16)] border border-[rgba(168,85,247,0.22)] rounded-xl overflow-hidden">
              {busHealth.map((bus) => {
                const ageSec = bus.lastGpsAt
                  ? Math.floor((Date.now() - new Date(bus.lastGpsAt).getTime()) / 1000)
                  : Infinity;
                const stale = bus.isActive && ageSec > 120;
                return (
                  <div
                    key={bus.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-3 bg-[#0B0912]/45"
                  >
                    <div>
                      <p className="text-sm font-bold text-[#F5F0FF]">{bus.busNumber}</p>
                      <p className="text-xs text-[#F5F0FF]/65">{bus.operator}</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <Badge variant={!bus.isActive ? 'muted' : stale ? 'outline' : 'solid'}>
                        {bus.isActive ? (stale ? 'Signal stale' : 'Live') : 'Off duty'}
                      </Badge>
                      <span className="font-mono-tabular text-[#F5F0FF]/80 inline-flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                        {formatElapsed(bus.lastGpsAt)}
                      </span>
                      {bus.accuracy != null && (
                        <span className="font-mono-tabular text-[#F5F0FF]/60">
                          ±{bus.accuracy} m
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          {/* Recent Client & Edge Errors */}
          <Card as="section" className="space-y-4">
            <h3 className="font-display text-lg font-bold text-[#F5F0FF]">
              Recent Monitoring Events (PII-Scrubbed)
            </h3>
            {clientErrors.length === 0 ? (
              <div className="flex items-center gap-2 text-sm text-[#C084FC]">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>No client runtime errors recorded in this session.</span>
              </div>
            ) : (
              <ul className="space-y-2 text-xs font-mono-tabular">
                {clientErrors.map((err) => (
                  <li
                    key={err.id}
                    className="p-3 rounded-xl bg-[#231C33] border border-[#C084FC]/60"
                  >
                    <p className="font-semibold text-[#F5F0FF]">{err.message}</p>
                    <p className="mt-1 text-[#F5F0FF]/60">{err.timestamp}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Recent Pilot Feedback */}
          <Card as="section" className="space-y-4">
            <div className="flex items-center gap-2">
              <MessageSquareHeart className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <h3 className="font-display text-lg font-bold text-[#F5F0FF]">
                Recent Pilot Feedback
              </h3>
            </div>
            {recentFeedback.length === 0 ? (
              <p className="text-sm text-[#F5F0FF]/65">No pilot feedback rows recorded yet.</p>
            ) : (
              <div className="divide-y divide-[rgba(168,85,247,0.16)] border border-[rgba(168,85,247,0.22)] rounded-xl overflow-hidden">
                {recentFeedback.map((fb) => (
                  <div key={fb.id} className="p-4 space-y-1 bg-[#0B0912]/45">
                    <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-[#F5F0FF]">
                      <span>ETA: {fb.eta_accuracy_rating}/5</span>
                      <span>Alerts: {fb.notification_usefulness_rating}/5</span>
                      <span className="text-[#F5F0FF]/55 font-normal">
                        {new Date(fb.created_at).toLocaleString()}
                      </span>
                    </div>
                    {fb.bugs_found && <p className="text-xs text-[#F5F0FF]/80">{fb.bugs_found}</p>}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </>
      )}
    </div>
  );
}
