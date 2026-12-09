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
import { Badge, Button, Card, GlassPanel, Toast } from '../components/ui';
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
              <Badge
                variant="outline"
                icon={<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Sample Simulation
              </Badge>
            ) : hasLiveTelemetry && busActive ? (
              <Badge
                variant="solid"
                icon={<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Official Real-Time GPS
              </Badge>
            ) : (
              <Badge
                variant="muted"
                icon={<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Official GPS · Offline
              </Badge>
            )}

            <Badge
              variant={isDemoMode ? 'muted' : hasLiveTelemetry ? 'solid' : 'outline'}
              icon={<Radio className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              {isDemoMode
                ? 'Demo mode'
                : hasLiveTelemetry
                  ? 'Supabase Realtime'
                  : 'Supabase Schedule'}
            </Badge>

            {isReconnecting && (
              <Badge
                variant="outline"
                icon={<RefreshCw className="w-3 h-3 animate-spin" aria-hidden="true" />}
              >
                Reconnecting...
              </Badge>
            )}
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="font-display text-2xl font-bold text-[#F5F0FF]">{busNumber} Live Map</h2>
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
                  className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[rgba(168,85,247,0.3)] bg-[#120F1C] text-xs sm:text-sm font-semibold text-[#F5F0FF] focus:outline-none focus:ring-2 focus:ring-[#A855F7]"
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
          <Button
            size="sm"
            onClick={handleOpenNewReport}
            leftIcon={<Megaphone className="w-4 h-4" aria-hidden="true" />}
          >
            Report
          </Button>

          {!activeDisruptionReason && (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowBackupManually((v) => !v)}
              leftIcon={<Route className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />}
            >
              {showBackupManually ? 'Hide Backups' : 'Backup Routes'}
            </Button>
          )}

          {isDemoMode && (
            <>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setDemoPaused((prev) => !prev)}
                leftIcon={
                  demoPaused ? (
                    <Play className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                  ) : (
                    <Pause className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                  )
                }
              >
                {demoPaused ? 'Resume Demo' : 'Pause Demo'}
              </Button>

              <Button variant="outline" size="sm" onClick={() => setDemoDelayed((prev) => !prev)}>
                Simulate: {demoDelayed ? 'Live' : 'Delayed signal'}
              </Button>

              <Button
                variant="secondary"
                size="sm"
                onClick={resetDemo}
                aria-label="Reset bus position to Salkia"
                leftIcon={<RotateCcw className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />}
              >
                Restart
              </Button>
            </>
          )}
        </div>
      </div>

      {(errorMsg || verifyNotice) && (
        <Toast variant="warning">
          <span className="text-xs sm:text-sm">{verifyNotice || errorMsg}</span>
        </Toast>
      )}

      {/* Polite Screen Reader ETA Announcer */}
      <div className="sr-only" aria-live="polite" aria-atomic="true">
        {politeAnnouncement}
      </div>

      {/* Responsive Split: Official GPS Map + Telemetry Glass Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 xl:col-span-8 h-[380px] sm:h-[460px] lg:h-[580px]">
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

        <GlassPanel
          as="section"
          strong
          aria-label="Official GPS live bus status details"
          className="lg:col-span-5 xl:col-span-4 flex flex-col justify-between gap-5"
        >
          <div className="space-y-4">
            <div className="lg:hidden w-10 h-1 rounded-full bg-[rgba(192,132,252,0.35)] mx-auto" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#C084FC]">
                  {isDemoMode
                    ? 'Sample Demo Simulation · Not live GPS'
                    : hasLiveTelemetry
                      ? 'Official Real-Time GPS Telemetry'
                      : 'Awaiting Real-Time Driver GPS'}
                </p>
                <h3 className="mt-0.5 font-display text-xl font-bold text-[#F5F0FF]">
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
                  className="text-xs font-semibold text-[#F5F0FF]/80"
                >
                  Stop Details
                </label>
                <button
                  type="button"
                  onClick={handleOpenNewReport}
                  className="text-xs font-semibold text-[#C084FC] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Megaphone className="w-3 h-3" aria-hidden="true" />
                  <span>Report at this stop</span>
                </button>
              </div>
              <div className="relative">
                <MapPin
                  className="w-4 h-4 text-[#C084FC] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  id="boarding-stop-select"
                  value={selectedStop?.id || ''}
                  onChange={(e) => setSelectedStopId(e.target.value)}
                  disabled={stops.length === 0}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-[rgba(168,85,247,0.28)] bg-[#0B0912] text-sm font-medium text-[#F5F0FF] focus:outline-none focus:ring-2 focus:ring-[#A855F7] disabled:opacity-60"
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

            {/* ETA / Passed Stop Callout */}
            {!isDemoMode && !hasLiveTelemetry ? (
              <div className="rounded-xl bg-[#0B0912]/80 border border-[rgba(168,85,247,0.22)] p-4 space-y-2">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs text-[#F5F0FF]/60">Estimated Arrival</p>
                    <p className="mt-1 font-display text-xl font-bold text-[#F5F0FF]">
                      {isLoading ? '...' : '—'}
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#F5F0FF]/55">No GPS signal yet</p>
                  </div>
                  <div>
                    <p className="text-xs text-[#F5F0FF]/60">Distance &amp; Speed</p>
                    <p className="mt-1 font-display text-xl font-bold text-[#F5F0FF]">—</p>
                    <p className="mt-0.5 text-[11px] text-[#F5F0FF]/55">Awaiting driver fix</p>
                  </div>
                </div>
                <p className="text-xs text-[#F5F0FF]/72 pt-2 border-t border-[rgba(168,85,247,0.16)]">
                  Route stops are loaded from Supabase. Start{' '}
                  <Link to="/driver" className="font-semibold text-[#C084FC] hover:underline">
                    Driver GPS Sharing
                  </Link>{' '}
                  to broadcast real-time bus coordinates.
                </p>
              </div>
            ) : eta.passedStop ? (
              <div className="rounded-xl bg-[#231C33] border-2 border-[#C084FC]/65 p-4 flex items-start gap-3">
                <AlertTriangle
                  className="w-5 h-5 text-[#C084FC] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <p className="text-sm font-bold text-[#F5F0FF]">Bus has passed your stop</p>
                  <p className="mt-0.5 text-xs text-[#F5F0FF]/75">
                    Currently {formatDistance(eta.distanceMetersAway)} past {selectedStop?.name}.
                    Select a stop further ahead or wait for the next {busNumber}.
                  </p>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#0B0912]/80 border border-[rgba(168,85,247,0.22)] p-3.5">
                  <p className="text-xs text-[#F5F0FF]/60">Estimated Arrival</p>
                  <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#F5F0FF]">
                    {isLoading
                      ? '...'
                      : eta.minutesAway === 0
                        ? 'Arriving'
                        : eta.minutesAway != null
                          ? `${eta.minutesAway} min`
                          : '—'}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#C084FC] capitalize">
                    {eta.confidence} confidence
                  </p>
                </div>

                <div className="rounded-xl bg-[#0B0912]/80 border border-[rgba(168,85,247,0.22)] p-3.5">
                  <p className="text-xs text-[#F5F0FF]/60">Distance to Stop</p>
                  <p className="mt-1 font-mono-tabular text-2xl font-bold text-[#F5F0FF]">
                    {formatDistance(eta.distanceMetersAway)}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#F5F0FF]/65 inline-flex items-center gap-1 tabular-nums">
                    <Gauge className="w-3 h-3 text-[#C084FC]" aria-hidden="true" />
                    <span>{currentSpeedKmh != null ? `${currentSpeedKmh} km/h` : '—'}</span>
                  </p>
                </div>
              </div>
            )}

            {isUnavailableOrOff && (isDemoMode || (hasLiveTelemetry && currentPosition)) && (
              <div className="rounded-xl bg-[#0B0912]/80 border border-dashed border-[rgba(168,85,247,0.34)] p-3.5 text-xs text-[#F5F0FF]/78 space-y-1">
                <p className="font-semibold text-[#F5F0FF]">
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

            <div className="space-y-2 text-sm border-t border-[rgba(168,85,247,0.16)] pt-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#F5F0FF]/60">Nearest stop</span>
                <span className="font-semibold text-[#F5F0FF] truncate">
                  {nearestStop?.name || (isDemoMode ? 'Corridor' : 'Waiting for GPS')}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[#F5F0FF]/60 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                  Last updated
                </span>
                <span className="font-mono-tabular text-xs text-[#C084FC]">
                  {formatSecondsAgo(secondsAgo)}
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <Button
              variant={busAlertSet ? 'secondary' : 'primary'}
              size="lg"
              fullWidth
              onClick={() => triggerBusAlert(selectedStop?.name || 'your stop', busNumber)}
              leftIcon={
                busAlertSet ? (
                  <BellRing className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                ) : (
                  <Bell className="w-4 h-4" aria-hidden="true" />
                )
              }
            >
              {busAlertSet ? `Alert Set for ${selectedStop?.name}` : 'Set alert for this bus'}
            </Button>
            <p className="text-xs text-center text-[#F5F0FF]/60">
              {busAlertSet
                ? 'Arrival alert added to your Notifications tab.'
                : 'Tap any stop marker on the map to update your boarding stop.'}{' '}
              <Link to="/notifications" className="font-semibold text-[#C084FC] hover:underline">
                Push &amp; schedule settings
              </Link>
            </p>
          </div>
        </GlassPanel>
      </div>

      {/* Accessible Text Summary / Stop Corridor List */}
      <Card as="section" aria-labelledby="corridor-stops-heading" padding="p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <h3
            id="corridor-stops-heading"
            className="font-display text-base font-bold text-[#F5F0FF]"
          >
            {busNumber} Corridor Stops ({stops.length})
          </h3>
          <span className="text-xs text-[#F5F0FF]/60">Keyboard accessible stop selector</span>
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
                  className={`w-full text-left px-3.5 py-2.5 rounded-xl border text-xs transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-[#231C33] border-[#C084FC] text-[#F5F0FF] shadow-[0_0_18px_-8px_rgba(168,85,247,0.7)]'
                      : 'bg-[#0B0912]/70 border-[rgba(168,85,247,0.18)] text-[#F5F0FF]/80 hover:bg-[#1A1527] hover:border-[rgba(192,132,252,0.4)]'
                  }`}
                >
                  <p className="font-semibold truncate">
                    {stop.order || idx + 1}. {stop.name}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#C084FC]/85">
                    {isNearest ? 'Bus near here · ' : ''}
                    {stop.scheduledTime || stop.area || 'Scheduled stop'}
                  </p>
                </button>
              </li>
            );
          })}
        </ol>
      </Card>

      {/* Backup Journeys */}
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
