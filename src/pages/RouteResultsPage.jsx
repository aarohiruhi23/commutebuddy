import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Bus,
  Columns3,
  MapPinOff,
  ShieldCheck,
  TrainFront,
  TramFront,
  WifiOff,
} from 'lucide-react';
import CompareRoutesModal from '../components/CompareRoutesModal';
import RouteCard from '../components/RouteCard';
import SkeletonCard from '../components/SkeletonCard';
import { Badge, Button, Card, EmptyState, Toast } from '../components/ui';
import { useApp } from '../context/AppContext';
import { getRoutes, getTransitDataStatus } from '../services/transitProvider';

const sortOptions = [
  { id: 'fastest', label: 'Fastest' },
  { id: 'cheapest', label: 'Cheapest' },
  { id: 'least-walking', label: 'Least walking' },
  { id: 'fewest-changes', label: 'Fewest changes' },
];

const modeFilterOptions = [
  { id: 'bus', label: 'Bus', icon: Bus },
  { id: 'train', label: 'Train', icon: TrainFront },
  { id: 'metro', label: 'Metro', icon: TramFront },
];

export default function RouteResultsPage() {
  const { journey, updateJourney } = useApp();
  const navigate = useNavigate();

  const [sortBy, setSortBy] = useState(journey.sortBy || 'fastest');
  const [allowedModes, setAllowedModes] = useState(
    journey.allowedModes || ['bus', 'train', 'metro']
  );
  const [timeMode, setTimeMode] = useState(journey.timeMode || 'Depart now');
  const [selectedTime, setSelectedTime] = useState(journey.selectedTime || '08:30');

  const [results, setResults] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [compareIds, setCompareIds] = useState([]);
  const [showCompareModal, setShowCompareModal] = useState(false);
  const [offlineNotice, setOfflineNotice] = useState(() => getTransitDataStatus().offlineNotice);
  const [dataSource, setDataSource] = useState(() => getTransitDataStatus().source);

  // Re-run routing engine whenever origin, destination, sort, modes, or time changes
  useEffect(() => {
    let active = true;

    async function loadRoutes() {
      setIsLoading(true);
      setErrorMsg('');

      if (allowedModes.length === 0) {
        setResults([]);
        setIsLoading(false);
        return;
      }

      try {
        const departAt = timeMode === 'Depart now' ? 'now' : `${timeMode}:${selectedTime}`;
        const found = await getRoutes({
          from: journey.from,
          to: journey.to,
          departAt,
          preferences: {
            sortBy,
            allowedModes,
          },
        });
        if (!active) return;
        setResults(found);
        const status = getTransitDataStatus();
        setOfflineNotice(status.offlineNotice);
        setDataSource(status.source);
        setCompareIds((prev) => prev.filter((id) => found.some((r) => r.id === id)));
      } catch (err) {
        if (!active) return;
        setErrorMsg(err.message || 'Unable to compute routes right now.');
        setResults([]);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    loadRoutes();
    return () => {
      active = false;
    };
  }, [journey.from, journey.to, sortBy, allowedModes, timeMode, selectedTime]);

  const toggleMode = (modeId) => {
    const exists = allowedModes.includes(modeId);
    const next = exists ? allowedModes.filter((m) => m !== modeId) : [...allowedModes, modeId];
    setAllowedModes(next);
    updateJourney({ allowedModes: next });
  };

  const handleSortChange = (nextSort) => {
    setSortBy(nextSort);
    updateJourney({ sortBy: nextSort });
  };

  const handleSelectJourney = (selected) => {
    updateJourney({
      selectedJourney: selected,
      timeMode,
      selectedTime,
    });
    setShowCompareModal(false);
    navigate('/route-details');
  };

  const handleToggleCompare = (journeyId) => {
    setCompareIds((prev) => {
      if (prev.includes(journeyId)) {
        return prev.filter((id) => id !== journeyId);
      }
      if (prev.length >= 3) return prev;
      return [...prev, journeyId];
    });
  };

  const comparedJourneys = results.filter((r) => compareIds.includes(r.id));

  return (
    <div className="space-y-6">
      {/* Header & Back Link */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <Link
            to="/plan"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C084FC] hover:underline mb-2"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Change journey</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold text-[#F5F0FF]">
              {journey.from?.name || 'Salkia'} → {journey.to?.name || 'Esplanade'}
            </h2>
            {dataSource === 'supabase' ? (
              <Badge
                variant="solid"
                icon={<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}
              >
                Live Supabase schedule
              </Badge>
            ) : (
              offlineNotice && (
                <Badge
                  variant="muted"
                  icon={<WifiOff className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  Offline data
                </Badge>
              )
            )}
          </div>
          <p className="mt-1 text-sm text-[#F5F0FF]/65">
            {isLoading
              ? 'Calculating optimal multi-modal routes...'
              : `${results.length} ${results.length === 1 ? 'route' : 'routes'} found · ${
                  timeMode === 'Depart now' ? 'Departing now' : `${timeMode} ${selectedTime}`
                }`}
          </p>
        </div>

        {/* Time Mode Quick Selector */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Departure timing mode"
            value={timeMode}
            onChange={(e) => setTimeMode(e.target.value)}
            className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[rgba(168,85,247,0.28)] bg-[#120F1C] text-xs sm:text-sm font-medium text-[#F5F0FF] focus:outline-none focus:ring-2 focus:ring-[#A855F7]"
          >
            <option value="Depart now">Depart now</option>
            <option value="Leave at">Leave at</option>
            <option value="Arrive by">Arrive by</option>
          </select>
          {timeMode !== 'Depart now' && (
            <input
              type="time"
              aria-label="Travel time"
              value={selectedTime}
              onChange={(e) => setSelectedTime(e.target.value)}
              className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[rgba(168,85,247,0.28)] bg-[#120F1C] text-xs sm:text-sm font-mono-tabular text-[#F5F0FF] focus:outline-none focus:ring-2 focus:ring-[#A855F7]"
            />
          )}
        </div>
      </div>

      {/* Controls Bar: Mode Toggles + Sort Chips + Compare Button */}
      <Card
        padding="p-4"
        className="flex flex-col xl:flex-row xl:items-center justify-between gap-4"
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#F5F0FF]/65 mr-1">Allow modes:</span>
          {modeFilterOptions.map((mode) => {
            const Icon = mode.icon;
            const active = allowedModes.includes(mode.id);
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => toggleMode(mode.id)}
                aria-pressed={active}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] border-[#C084FC] text-[#0B0912]'
                    : 'bg-[#1A1527] border-[rgba(168,85,247,0.22)] text-[#F5F0FF]/72 hover:bg-[#231C33] hover:text-[#F5F0FF]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Sort route results"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0B0912] border border-[rgba(168,85,247,0.2)]"
          >
            {sortOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => handleSortChange(option.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  sortBy === option.id
                    ? 'bg-[#231C33] border border-[#C084FC]/60 text-[#F5F0FF] shadow-sm'
                    : 'text-[#F5F0FF]/65 hover:text-[#F5F0FF]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {compareIds.length >= 2 && (
            <Button
              size="sm"
              onClick={() => setShowCompareModal(true)}
              leftIcon={<Columns3 className="w-4 h-4" aria-hidden="true" />}
              className="whitespace-nowrap"
            >
              Compare ({compareIds.length})
            </Button>
          )}
        </div>
      </Card>

      {/* Error State */}
      {errorMsg && (
        <Toast variant="warning" title="Could not calculate routes">
          <p className="mt-1 text-sm inline-flex items-center gap-1.5">
            <AlertCircle className="w-4 h-4 text-[#C084FC] shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </p>
        </Toast>
      )}

      {/* Route Cards / Loading Skeletons / Empty State */}
      <div className="space-y-4">
        {isLoading ? (
          <>
            <SkeletonCard rows={2} />
            <SkeletonCard rows={2} />
            <SkeletonCard rows={2} />
          </>
        ) : results.length > 0 ? (
          results.map((item) => (
            <RouteCard
              key={item.id}
              journey={item}
              timeMode={timeMode}
              selectedTime={selectedTime}
              isSelected={journey.selectedJourney?.id === item.id}
              isCompared={compareIds.includes(item.id)}
              compareDisabled={compareIds.length >= 3}
              onToggleCompare={handleToggleCompare}
              onSelect={handleSelectJourney}
            />
          ))
        ) : (
          <EmptyState
            icon={<MapPinOff className="w-6 h-6" aria-hidden="true" />}
            title="No route found for this selection"
            description={
              allowedModes.length === 0
                ? 'All transport modes are turned off. Enable at least one mode (Bus, Train, or Metro) above.'
                : 'No transit stops were found within 1 km of one of your chosen points, or no path exists with your current mode filters.'
            }
            action={
              <div className="flex flex-wrap items-center justify-center gap-3">
                {allowedModes.length < 3 && (
                  <Button
                    onClick={() => {
                      const all = ['bus', 'train', 'metro'];
                      setAllowedModes(all);
                      updateJourney({ allowedModes: all });
                    }}
                  >
                    Enable all transport modes
                  </Button>
                )}
                <Link
                  to="/plan"
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-[rgba(168,85,247,0.34)] bg-[#1A1527] hover:bg-[#231C33] text-sm font-semibold text-[#F5F0FF] inline-flex items-center transition-colors"
                >
                  Try a nearby stop
                </Link>
              </div>
            }
          />
        )}
      </div>

      {showCompareModal && (
        <CompareRoutesModal
          journeys={comparedJourneys}
          onClose={() => setShowCompareModal(false)}
          onSelectJourney={handleSelectJourney}
        />
      )}
    </div>
  );
}
