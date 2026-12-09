import { Suspense, lazy, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Bookmark,
  Bus,
  CheckCircle2,
  Clock,
  Footprints,
  IndianRupee,
  Megaphone,
  Navigation,
  Repeat,
  TrainFront,
  TramFront,
} from 'lucide-react';
import BackupJourneysCard from '../components/BackupJourneysCard';
import ReportModalSheet from '../components/ReportModalSheet';
import { formatTimeWindow } from '../components/RouteCard';
import SkeletonCard from '../components/SkeletonCard';
import { Button, Card, EmptyState, Toast } from '../components/ui';
import { useApp } from '../context/AppContext';
import { bus56Stops } from '../data/demoData';

const RouteLegMap = lazy(() => import('../components/RouteLegMap'));

const legIconMap = {
  walk: Footprints,
  bus: Bus,
  train: TrainFront,
  metro: TramFront,
};

const transitBadgeColors = [
  'bg-[#231C33] text-[#C084FC] border-[rgba(192,132,252,0.45)]',
  'bg-[#1A1527] text-[#F5F0FF] border-[rgba(168,85,247,0.45)]',
  'bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] border-[#C084FC]',
];

export default function RouteDetailsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const {
    journey,
    savedRoutes,
    addSavedRoute,
    setTrackingTarget,
    dbBuses,
    dbStops,
    submitCommunityReport,
  } = useApp();

  const activeJourney = location.state?.journeyData || journey.selectedJourney;

  const [customName, setCustomName] = useState('');
  const [savedFeedback, setSavedFeedback] = useState('');
  const [reportTarget, setReportTarget] = useState(null);
  const [reportSavedBanner, setReportSavedBanner] = useState('');

  if (!activeJourney) {
    return (
      <div className="max-w-2xl mx-auto">
        <EmptyState
          icon={<Bus className="w-6 h-6" aria-hidden="true" />}
          title="No route selected yet"
          description="Search for a journey from Salkia to Esplanade (or any location) to view step-by-step directions and the multi-leg map."
          action={
            <Link
              to="/plan"
              className="inline-flex min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-sm font-bold items-center justify-center"
            >
              Plan a Route
            </Link>
          }
        />
      </div>
    );
  }

  const transitLegs = activeJourney.legs.filter((l) => l.mode !== 'walk');
  const firstBusOrTransitLeg = transitLegs.find((l) => l.mode === 'bus') || transitLegs[0] || null;
  const routeTitle =
    transitLegs.length > 0
      ? transitLegs.map((l) => l.routeName).join(' + ')
      : 'Direct Walking Route';

  const originName = activeJourney.legs[0]?.from?.name || journey.from?.name || 'Origin';
  const destName =
    activeJourney.legs[activeJourney.legs.length - 1]?.to?.name ||
    journey.to?.name ||
    'Destination';
  const timeWindow = formatTimeWindow(
    activeJourney.totalDurationMin,
    journey.timeMode,
    journey.selectedTime
  );

  const alreadySaved = savedRoutes.some((item) => item.journeyData?.id === activeJourney.id);

  const handleSaveRoute = () => {
    const label = customName.trim() || `${routeTitle} (${originName} → ${destName})`;
    addSavedRoute({
      name: label,
      from: originName,
      to: destName,
      fromLocation: activeJourney.legs[0]?.from || journey.from,
      toLocation: activeJourney.legs[activeJourney.legs.length - 1]?.to || journey.to,
      summary: `${routeTitle} · ${activeJourney.totalDurationMin} mins · ₹${activeJourney.totalCost} · ${activeJourney.changes} ${
        activeJourney.changes === 1 ? 'change' : 'changes'
      }`,
      busNumber: firstBusOrTransitLeg?.routeName || 'Bus 56',
      boardingStop: firstBusOrTransitLeg?.from?.name || originName,
      journeyData: activeJourney,
    });
    setSavedFeedback(`Saved "${label}" to Saved Routes.`);
  };

  const handleTrackThisBus = () => {
    const boardingName = firstBusOrTransitLeg?.from?.name || 'Salkia School Road';
    const normalizedBoarding = boardingName.toLowerCase();
    const firstToken = normalizedBoarding.split(' ')[0];
    const matchedDbStop = dbStops.find(
      (s) =>
        s.name.toLowerCase() === normalizedBoarding || s.name.toLowerCase().includes(firstToken)
    );
    const matchedDemoStop = bus56Stops.find(
      (s) =>
        s.name.toLowerCase() === normalizedBoarding || s.name.toLowerCase().includes(firstToken)
    );

    setTrackingTarget({
      busNumber: firstBusOrTransitLeg?.routeName || 'Bus 56',
      boardingStopName: boardingName,
      stopId: matchedDbStop?.id || matchedDemoStop?.id || boardingName,
    });
    navigate('/track');
  };

  let transitLegCounter = 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/routes"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C084FC] hover:underline mb-2"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to route results</span>
          </Link>
          <h2 className="font-display text-2xl font-bold text-[#F5F0FF]">{routeTitle}</h2>
          <p className="mt-0.5 text-sm text-[#F5F0FF]/65 font-mono-tabular">
            {originName} → {destName} · {timeWindow}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {firstBusOrTransitLeg && (
            <Button
              onClick={handleTrackThisBus}
              leftIcon={<Navigation className="w-4 h-4" aria-hidden="true" />}
              className="whitespace-nowrap"
            >
              Track this bus
            </Button>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <Card padding="p-4 sm:p-5" className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#231C33] text-[#C084FC] flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-[#F5F0FF]/60">Total Time</p>
            <p className="font-display font-bold text-base text-[#F5F0FF] tabular-nums">
              {activeJourney.totalDurationMin} mins
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#231C33] text-[#C084FC] flex items-center justify-center shrink-0">
            <IndianRupee className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-[#F5F0FF]/60">Approx. Cost</p>
            <p className="font-display font-bold text-base text-[#F5F0FF] tabular-nums">
              ₹{activeJourney.totalCost}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#231C33] text-[#C084FC] flex items-center justify-center shrink-0">
            <Footprints className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-[#F5F0FF]/60">Walking</p>
            <p className="font-display font-bold text-base text-[#F5F0FF] tabular-nums">
              {activeJourney.walkingDistanceM} m
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#231C33] text-[#C084FC] flex items-center justify-center shrink-0">
            <Repeat className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xs text-[#F5F0FF]/60">Transfers</p>
            <p className="font-display font-bold text-base text-[#F5F0FF] tabular-nums">
              {activeJourney.changes === 0 ? 'Direct (0)' : `${activeJourney.changes} changes`}
            </p>
          </div>
        </div>
      </Card>

      {/* Main Split: Step-by-Step Timeline + Multi-Leg Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Step-by-step Timeline */}
        <Card as="section" aria-labelledby="timeline-heading" className="lg:col-span-6 space-y-5">
          <h3 id="timeline-heading" className="font-display text-lg font-bold text-[#F5F0FF]">
            Step-by-Step Journey
          </h3>

          <ol className="space-y-5">
            {activeJourney.legs.map((leg, index) => {
              const Icon = legIconMap[leg.mode] || Bus;
              const isWalk = leg.mode === 'walk';
              const isLast = index === activeJourney.legs.length - 1;
              const hasPriorTransit = activeJourney.legs
                .slice(0, index)
                .some((l) => l.mode !== 'walk');

              const stopCount = leg.stops ? Math.max(1, leg.stops.length - 1) : 1;
              const badgeStyle = isWalk
                ? 'bg-[#0B0912] text-[#F5F0FF]/75 border-dashed border-[rgba(168,85,247,0.3)]'
                : transitBadgeColors[transitLegCounter % transitBadgeColors.length];

              if (!isWalk) transitLegCounter += 1;

              return (
                <li key={`detail_leg_${index}`} className="relative flex gap-4">
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className={`absolute left-5 top-11 bottom-0 w-0.5 ${
                        isWalk
                          ? 'border-l-2 border-dashed border-[rgba(168,85,247,0.35)]'
                          : 'bg-gradient-to-b from-[#A855F7] to-[#C084FC]/40'
                      }`}
                    />
                  )}

                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${badgeStyle}`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>

                  <div className="flex-1 pb-2 min-w-0">
                    <p className="text-xs font-semibold text-[#C084FC]">
                      {isWalk
                        ? index === 0
                          ? `Walk to Boarding Stop · ${leg.to.name}`
                          : isLast
                            ? `Final Walk to Destination · ${leg.to.name}`
                            : `Transfer Walk · ${leg.from.name} → ${leg.to.name}`
                        : hasPriorTransit
                          ? `Change to ${leg.routeName} at ${leg.from.name}`
                          : `Board ${leg.routeName} at ${leg.from.name}`}
                    </p>

                    <h4 className="mt-1 text-sm sm:text-base font-bold text-[#F5F0FF]">
                      {isWalk
                        ? `${leg.routeName}: ${leg.distanceM} m (${leg.durationMin} mins)`
                        : `Ride ${leg.routeName} for ${stopCount} ${
                            stopCount === 1 ? 'stop' : 'stops'
                          } to ${leg.to.name}`}
                    </h4>

                    <p className="mt-1 text-xs text-[#F5F0FF]/60 font-mono-tabular">
                      {leg.durationMin} mins · {(leg.distanceM / 1000).toFixed(2)} km
                      {leg.frequencyMin ? ` · Every ~${leg.frequencyMin} mins` : ''}
                    </p>

                    {!isWalk && leg.stops && leg.stops.length > 0 && (
                      <div className="mt-2.5 text-xs text-[#F5F0FF]/78 bg-[#0B0912]/70 border border-[rgba(168,85,247,0.18)] rounded-xl p-3 space-y-2">
                        <div>
                          <span className="font-semibold text-[#F5F0FF]">
                            Stops ({leg.stops.length}):{' '}
                          </span>
                          {leg.stops.map((s) => s.name).join(' → ')}
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setReportTarget({
                              busNumber: leg.routeName,
                              stopName: leg.from.name,
                            })
                          }
                          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C084FC] hover:underline cursor-pointer"
                        >
                          <Megaphone className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Report issue at {leg.from.name}</span>
                        </button>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>

          {/* Save This Route Controls */}
          <div className="pt-4 border-t border-[rgba(168,85,247,0.18)] space-y-3">
            <label
              htmlFor="save-custom-name"
              className="block text-xs font-semibold text-[#F5F0FF]/80"
            >
              Save this journey (optional custom name)
            </label>
            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                id="save-custom-name"
                type="text"
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="e.g., Home to Work, Morning Express"
                className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-[rgba(168,85,247,0.26)] bg-[#0B0912] text-sm text-[#F5F0FF] placeholder:text-[#F5F0FF]/45 focus:outline-none focus:ring-2 focus:ring-[#A855F7]"
              />
              <Button
                variant="secondary"
                onClick={handleSaveRoute}
                disabled={alreadySaved && !customName.trim()}
                leftIcon={<Bookmark className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />}
                className="whitespace-nowrap"
              >
                {alreadySaved && !customName.trim() ? 'Saved' : 'Save this route'}
              </Button>
            </div>
            {savedFeedback && (
              <p className="text-xs font-semibold text-[#C084FC] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{savedFeedback}</span>
              </p>
            )}
          </div>
        </Card>

        {/* Multi-Leg Map */}
        <section className="lg:col-span-6 space-y-3">
          <Card padding="p-4 sm:p-5" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-bold text-[#F5F0FF]">Route Map</h3>
              <p className="text-xs text-[#F5F0FF]/60">
                Solid lines: transit legs · Dashed lines: walking
              </p>
            </div>
            <Suspense fallback={<SkeletonCard rows={5} />}>
              <RouteLegMap journey={activeJourney} />
            </Suspense>
          </Card>

          {reportSavedBanner && (
            <Toast variant="success">
              <span className="text-xs font-medium">{reportSavedBanner}</span>
            </Toast>
          )}
        </section>
      </div>

      {/* Backup routes in case preferred transit leg is crowded or delayed */}
      <BackupJourneysCard
        origin={activeJourney.legs[0]?.from || journey.from}
        destination={activeJourney.legs[activeJourney.legs.length - 1]?.to || journey.to}
        avoidBusNumber={firstBusOrTransitLeg?.routeName || 'Bus 56'}
      />

      <ReportModalSheet
        isOpen={Boolean(reportTarget)}
        onClose={() => setReportTarget(null)}
        onSubmit={async (payload) => {
          await submitCommunityReport(payload);
          setReportSavedBanner(
            `Community report posted for ${payload.busNumber} at ${payload.stopName}.`
          );
        }}
        busNumber={reportTarget?.busNumber || firstBusOrTransitLeg?.routeName || 'Bus 56'}
        busId={
          dbBuses.find(
            (b) =>
              b.bus_number?.toLowerCase() ===
              String(reportTarget?.busNumber || firstBusOrTransitLeg?.routeName || '').toLowerCase()
          )?.id || null
        }
        stops={dbStops}
        defaultStopName={reportTarget?.stopName || ''}
      />
    </div>
  );
}
