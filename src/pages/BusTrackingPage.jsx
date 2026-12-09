import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  BellRing,
  Clock,
  Gauge,
  MapPin,
  Megaphone,
  Pause,
  Play,
  Radio,
  RefreshCw,
  RotateCcw,
  Route,
  ShieldCheck,
} from 'lucide-react';
import BackupJourneysCard from '../components/BackupJourneysCard';
import BusStatusBadge from '../components/BusStatusBadge';
import CommunityReportsPanel from '../components/CommunityReportsPanel';
import ReportModalSheet from '../components/ReportModalSheet';
import SkeletonCard from '../components/SkeletonCard';
import { useApp } from '../context/AppContext';
import { useLiveBusTracking } from '../hooks/useLiveBusTracking';
import { detectCommunityDisruptionSignal } from '../services/communityService';

const MapView = lazy(() => import('../components/MapView'));

export default function BusTrackingPage() {
  const {
    isDemoMode: appDemoMode,
    emailVerified,
    busAlertSet,
    triggerBusAlert,
    trackingTarget,
    setTrackingTarget,
    dbBuses,
    journey,
    currentActorId,
    communityReports,
    disruptions,
    userReportVotes,
    userFlaggedReportIds,
    submitCommunityReport,
    editCommunityReport,
    deleteCommunityReport,
    voteOnCommunityReport,
    flagCommunityReport,
  } = useApp();

  const [selectedStopId, setSelectedStopId] = useState(
    trackingTarget?.stopId || trackingTarget?.boardingStopName || (appDemoMode ? 'stop_1' : '')
  );
  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [editingReport, setEditingReport] = useState(null);
  const [showBackupManually, setShowBackupManually] = useState(false);
  const [verifyNotice, setVerifyNotice] = useState('');

  useEffect(() => {
    if (trackingTarget?.stopId) {
      setSelectedStopId(trackingTarget.stopId);
    } else if (trackingTarget?.boardingStopName) {
      setSelectedStopId(trackingTarget.boardingStopName);
    }
  }, [trackingTarget?.stopId, trackingTarget?.boardingStopName]);

  const {
    isDemoMode,
    hasLiveTelemetry,
    isLoading,
    isReconnecting,
    errorMsg,
    busId,
    busNumber,
    busActive,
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
    demoPaused,
    setDemoPaused,
    demoDelayed,
    setDemoDelayed,
    resetDemo,
  } = useLiveBusTracking({
    busNumber: trackingTarget?.busNumber || 'Bus 56',
    selectedStopId,
  });

  const [politeAnnouncement, setPoliteAnnouncement] = useState('');
  const lastAnnouncedKeyRef = useRef('');

  useEffect(() => {
    if (isLoading || !selectedStop) return;
    const key = `${liveStatus}|${eta.passedStop}|${eta.minutesAway}|${selectedStop.id}`;
    if (key === lastAnnouncedKeyRef.current) return;
    lastAnnouncedKeyRef.current = key;

    if (!isDemoMode && !hasLiveTelemetry) {
      setPoliteAnnouncement(`${busNumber} status: ${liveStatus}. No live GPS received yet.`);
    } else if (eta.passedStop) {
      setPoliteAnnouncement(`${busNumber} has passed ${selectedStop.name}. Status: ${liveStatus}.`);
    } else if (eta.minutesAway === 0) {
      setPoliteAnnouncement(`${busNumber} is arriving now at ${selectedStop.name}.`);
    } else if (eta.minutesAway != null) {
      setPoliteAnnouncement(
        `${busNumber} estimated arrival at ${selectedStop.name}: ${eta.minutesAway} minutes. Status: ${liveStatus}.`
      );
    } else {
      setPoliteAnnouncement(`${busNumber} status updated: ${liveStatus}.`);
    }
  }, [
    isLoading,
    isDemoMode,
    hasLiveTelemetry,
    selectedStop,
    liveStatus,
    eta.passedStop,
    eta.minutesAway,
    busNumber,
  ]);

  const formatSecondsAgo = (sec) => {
    if (sec == null) return 'No GPS yet';
    if (sec < 5) return 'just now';
    if (sec < 60) return `${sec} seconds ago`;
    const mins = Math.floor(sec / 60);
    return `${mins} ${mins === 1 ? 'minute' : 'minutes'} ago`;
  };

  const formatDistance = (meters) => {
    if (meters == null) return '—';
    if (meters >= 1000) return `${(meters / 1000).toFixed(1)} km`;
    return `${meters} m`;
  };

  const isUnavailableOrOff =
    liveStatus === 'Tracking unavailable' || liveStatus === 'Not operating';

  // Detect if backup routes should be highlighted automatically due to delay, crowd, or outage
  const communitySignal = useMemo(
    () => detectCommunityDisruptionSignal(communityReports),
    [communityReports]
  );

  const liveDelaySignal = useMemo(() => {
    if (liveStatus === 'Not operating') {
      return { reason: 'not_running', label: `${busNumber} is not operating right now` };
    }
    if (liveStatus === 'Tracking unavailable') {
      return { reason: 'unavailable', label: 'Live GPS unavailable — consider backup options' };
    }
    if (
      liveStatus === 'Delayed signal' ||
      liveStatus === 'Delayed' ||
      (currentSpeedKmh != null && currentSpeedKmh < 10)
    ) {
      return { reason: 'delayed', label: `${busNumber} is running slower than usual` };
    }
    return null;
  }, [liveStatus, busNumber, currentSpeedKmh]);

  const activeDisruptionReason = liveDelaySignal || communitySignal;
  const shouldShowBackups = Boolean(activeDisruptionReason) || showBackupManually;

  const liveTelemetryForVerification = useMemo(
    () => ({
      isDemoMode,
      liveStatus,
      busActive,
      secondsAgo: secondsAgo ?? Infinity,
      currentSpeedKmh: currentSpeedKmh ?? 0,
      currentPosition: isDemoMode || hasLiveTelemetry ? currentPosition : null,
      stops,
    }),
    [
      isDemoMode,
      hasLiveTelemetry,
      liveStatus,
      busActive,
      secondsAgo,
      currentSpeedKmh,
      currentPosition,
      stops,
    ]
  );

  const handleOpenNewReport = () => {
    if (!appDemoMode && !emailVerified) {
      setVerifyNotice(
        'Please verify your email address before submitting or voting on community reports.'
      );
      return;
    }
    setVerifyNotice('');
    setEditingReport(null);
    setReportSheetOpen(true);
  };

  const handleOpenEditReport = (report) => {
    setEditingReport(report);
    setReportSheetOpen(true);
  };

  const handleSubmitReport = async (payload) => {
    if (editingReport) {
      await editCommunityReport(editingReport.id, payload);
    } else {
      await submitCommunityReport(payload);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header with Official Real-Time GPS vs Demo Simulation indicator, Bus Selector & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            {isDemoMode ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sample Simulation</span>
              </span>
            ) : hasLiveTelemetry && busActive ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Official Real-Time GPS</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Official GPS · Offline</span>
              </span>
            )}

            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold border ${
                isDemoMode
                  ? 'bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800'
                  : 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/50 dark:text-blue-300 dark:border-blue-800'
              }`}
            >
              <Radio className="w-3.5 h-3.5" aria-hidden="true" />
              <span>
                {isDemoMode
                  ? 'Demo mode'
                  : hasLiveTelemetry
                    ? 'Supabase Realtime'
                    : 'Supabase Schedule'}
              </span>
            </span>

            {isReconnecting && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-800">
                <RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />
                <span>Reconnecting...</span>
              </span>
            )}
          </div>

          <div className="mt-1.5 flex flex-wrap items-center gap-3">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {busNumber} Live Map
            </h2>
            {dbBuses.length > 1 && (
              <div>
                <label htmlFor="tracked-bus-select" className="sr-only">
                  Select bus route to track
                </label>
                <select
                  id="tracked-bus-select"
                  value={busNumber}
                  onChange={(e) => {
                    const nextNum = e.target.value;
                    setSelectedStopId('');
                    setTrackingTarget({
                      busNumber: nextNum,
                      boardingStopName: '',
                      stopId: '',
                    });
                  }}
                  className="min-h-[38px] px-3 py-1 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-semibold text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {dbBuses.map((b) => (
                    <option key={b.id} value={b.bus_number}>
                      {b.bus_number}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleOpenNewReport}
            className="min-h-[42px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors"
          >
            <Megaphone className="w-4 h-4" aria-hidden="true" />
            <span>Report</span>
          </button>

          {!activeDisruptionReason && (
            <button
              type="button"
              onClick={() => setShowBackupManually((v) => !v)}
              className="min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <Route className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showBackupManually ? 'Hide Backups' : 'Backup Routes'}</span>
            </button>
          )}

          {/* Demo mode interactive preview controls */}
          {isDemoMode && (
            <>
              <button
                type="button"
                onClick={() => setDemoPaused((prev) => !prev)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                {demoPaused ? (
                  <>
                    <Play className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Resume Demo</span>
                  </>
                ) : (
                  <>
                    <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Pause Demo</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setDemoDelayed((prev) => !prev)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
              >
                Simulate: {demoDelayed ? 'Live' : 'Delayed signal'}
              </button>

              <button
                type="button"
                onClick={resetDemo}
                aria-label="Reset bus position to Salkia"
                className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Restart</span>
              </button>
            </>
          )}
        </div>
      </div>

      {(errorMsg || verifyNotice) && (
        <div className="bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 rounded-2xl p-4 text-xs sm:text-sm text-orange-800 dark:text-orange-200">
          {verifyNotice || errorMsg}
        </div>
      )}

      {/* Polite Screen Reader ETA Announcer (updates only on minute or status change) */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {politeAnnouncement}
      </div>

      {/* Responsive Split: Official GPS Map + Official GPS Telemetry Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 xl:col-span-8 h-[360px] sm:h-[440px] lg:h-[560px]">
          <Suspense fallback={<SkeletonCard rows={6} />}>
            <MapView
              stops={stops}
              routePath={routePath}
              busPosition={currentPosition}
              heading={heading}
              selectedStopId={selectedStop?.id}
              onSelectStop={setSelectedStopId}
              busStatus={liveStatus}
              busNumber={busNumber}
            />
          </Suspense>
        </div>

        <section
          aria-label="Official GPS live bus status details"
          className="lg:col-span-5 xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="lg:hidden w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <p
                  className={`text-xs font-semibold ${
                    isDemoMode
                      ? 'text-amber-700 dark:text-amber-400'
                      : hasLiveTelemetry
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {isDemoMode
                    ? 'Sample Demo Simulation · Not live GPS'
                    : hasLiveTelemetry
                      ? 'Official Real-Time GPS Telemetry'
                      : 'Awaiting Real-Time Driver GPS'}
                </p>
                <h3 className="mt-0.5 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {busNumber}
                </h3>
              </div>
              <BusStatusBadge status={liveStatus} />
            </div>

            {/* Boarding Stop Details & Quick Stop Report */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="boarding-stop-select"
                  className="text-xs font-semibold text-slate-600 dark:text-slate-300"
                >
                  Stop Details
                </label>
                <button
                  type="button"
                  onClick={handleOpenNewReport}
                  className="text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
                >
                  <Megaphone className="w-3 h-3" aria-hidden="true" />
                  <span>Report at this stop</span>
                </button>
              </div>
              <div className="relative">
                <MapPin
                  className="w-4 h-4 text-blue-600 dark:text-blue-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  id="boarding-stop-select"
                  value={selectedStop?.id || ''}
                  onChange={(e) => setSelectedStopId(e.target.value)}
                  disabled={stops.length === 0}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:opacity-60"
                >
                  {stops.length === 0 ? (
                    <option value="">{isLoading ? 'Loading stops...' : 'No stops mapped'}</option>
                  ) : (
                    stops.map((stop, idx) => (
                      <option key={stop.id} value={stop.id}>
                        {stop.order || idx + 1}. {stop.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* ETA / Passed Stop Callout (only shown when Demo simulation or real GPS telemetry exists) */}
            {!isDemoMode && !hasLiveTelemetry ? (
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Arrival</p>
                    <p className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                      {isLoading ? '...' : '—'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      No GPS signal yet
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Distance &amp; Speed
                    </p>
                    <p className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white">
                      —
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      Awaiting driver fix
                    </p>
                  </div>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200 dark:border-slate-800">
                  Route stops are loaded from Supabase. Start{' '}
                  <Link
                    to="/driver"
                    className="font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                  >
                    Driver GPS Sharing
                  </Link>{' '}
                  to broadcast real-time bus coordinates.
                </p>
              </div>
            ) : eta.passedStop ? (
              <div className="rounded-xl bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 p-4 flex items-start gap-3">
                <AlertTriangle
                  className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-bold text-orange-900 dark:text-orange-200">
                    Bus has passed your stop
                  </p>
                  <p className="mt-0.5 text-xs text-orange-800 dark:text-orange-300">
                    Currently {formatDistance(eta.distanceMetersAway)} past {selectedStop?.name}.
                    Select a stop further ahead or wait for the next {busNumber}.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Arrival</p>
                  <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {isLoading
                      ? '...'
                      : eta.minutesAway === 0
                        ? 'Arriving'
                        : eta.minutesAway != null
                          ? `${eta.minutesAway} min`
                          : '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                    {eta.confidence} confidence
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5">
                  <p className="text-xs text-slate-500 dark:text-slate-400">Distance to Stop</p>
                  <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                    {formatDistance(eta.distanceMetersAway)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1 tabular-nums">
                    <Gauge className="w-3 h-3" aria-hidden="true" />
                    <span>{currentSpeedKmh != null ? `${currentSpeedKmh} km/h` : '—'}</span>
                  </p>
                </div>
              </div>
            )}

            {isUnavailableOrOff && (isDemoMode || (hasLiveTelemetry && currentPosition)) && (
              <div className="rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 p-3.5 text-xs text-slate-700 dark:text-slate-300 space-y-1">
                <p className="font-semibold text-slate-900 dark:text-white">
                  {liveStatus === 'Not operating'
                    ? 'This bus is not currently operating.'
                    : 'Live GPS signal has paused.'}
                </p>
                {currentPosition && (
                  <p className="font-mono-tabular">
                    Last known: {nearestStop?.name || 'Corridor'} ({currentPosition[0].toFixed(4)},{' '}
                    {currentPosition[1].toFixed(4)})
                  </p>
                )}
                {recordedAt && (
                  <p>
                    Recorded at{' '}
                    {new Date(recordedAt).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </p>
                )}
              </div>
            )}

            <div className="space-y-2 text-sm border-t border-slate-100 dark:border-slate-800 pt-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Nearest stop</span>
                <span className="font-medium text-slate-900 dark:text-white truncate">
                  {nearestStop?.name || (isDemoMode ? 'Corridor' : 'Waiting for GPS')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  Last updated
                </span>
                <span className="font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                  {formatSecondsAgo(secondsAgo)}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => triggerBusAlert(selectedStop?.name || 'your stop', busNumber)}
              className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                busAlertSet
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {busAlertSet ? (
                <>
                  <BellRing className="w-4 h-4" aria-hidden="true" />
                  <span>Alert Set for {selectedStop?.name}</span>
                </>
              ) : (
                <>
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  <span>Set alert for this bus</span>
                </>
              )}
            </button>
            <p className="text-xs text-center text-slate-500 dark:text-slate-400">
              {busAlertSet
                ? 'Arrival alert added to your Notifications tab.'
                : 'Tap any stop marker on the map to update your boarding stop.'}{' '}
              <Link
                to="/notifications"
                className="font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                Push &amp; schedule settings
              </Link>
            </p>
          </div>
        </section>
      </div>

      {/* Accessible Text Summary / Stop Corridor List for keyboard & screen-reader navigation */}
      <section
        aria-labelledby="corridor-stops-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3
            id="corridor-stops-heading"
            className="font-display text-base font-bold text-slate-900 dark:text-white"
          >
            {busNumber} Corridor Stops ({stops.length})
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Keyboard accessible stop selector
          </span>
        </div>
        <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {stops.map((stop, idx) => {
            const isSelected = stop.id === selectedStop?.id;
            const isNearest = stop.id === nearestStop?.id;
            return (
              <li key={stop.id}>
                <button
                  type="button"
                  onClick={() => setSelectedStopId(stop.id)}
                  aria-pressed={isSelected}
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition-colors ${
                    isSelected
                      ? 'bg-blue-50 border-blue-600 text-blue-900 dark:bg-blue-950/50 dark:text-white'
                      : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <p className="font-semibold truncate">
                    {stop.order || idx + 1}. {stop.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {isNearest ? 'Bus near here · ' : ''}
                    {stop.scheduledTime || stop.area || 'Scheduled stop'}
                  </p>
                </button>
              </li>
            );
          })}
        </ol>
      </section>

      {/* Backup Journeys suggested automatically on delay, overcrowding, or outage */}
      {shouldShowBackups && (
        <BackupJourneysCard
          origin={
            selectedStop
              ? {
                  name: selectedStop.name,
                  lat: selectedStop.coords?.[0] ?? selectedStop.lat,
                  lng: selectedStop.coords?.[1] ?? selectedStop.lng,
                }
              : journey.from
          }
          destination={journey.to}
          avoidBusNumber={busNumber}
          disruptionReason={activeDisruptionReason}
        />
      )}

      {/* Community Reports Feed (clearly separated from Official GPS) */}
      <CommunityReportsPanel
        reports={communityReports}
        disruptions={disruptions}
        liveTelemetry={liveTelemetryForVerification}
        currentActorId={currentActorId}
        userVotes={userReportVotes}
        flaggedReportIds={userFlaggedReportIds}
        onOpenReportModal={handleOpenNewReport}
        onEditReport={handleOpenEditReport}
        onDeleteReport={deleteCommunityReport}
        onVoteReport={voteOnCommunityReport}
        onFlagReport={flagCommunityReport}
      />

      {/* Report Bottom Sheet / Modal */}
      <ReportModalSheet
        isOpen={reportSheetOpen}
        onClose={() => {
          setReportSheetOpen(false);
          setEditingReport(null);
        }}
        onSubmit={handleSubmitReport}
        busNumber={busNumber}
        busId={busId}
        stops={stops}
        defaultStopId={selectedStop?.id}
        defaultStopName={selectedStop?.name}
        editingReport={editingReport}
      />
    </div>
  );
}
