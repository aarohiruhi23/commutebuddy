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
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline mb-2"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Change journey</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {journey.from?.name || 'Salkia'} → {journey.to?.name || 'Esplanade'}
            </h2>
            {dataSource === 'supabase' ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 whitespace-nowrap">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Live Supabase schedule</span>
              </span>
            ) : (
              offlineNotice && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800 whitespace-nowrap">
                  <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Offline data</span>
                </span>
              )
            )}
          </div>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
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
            className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100"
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
              className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs sm:text-sm font-mono-tabular text-slate-800 dark:text-slate-100"
            />
          )}
        </div>
      </div>

      {/* Controls Bar: Mode Toggles + Sort Chips + Compare Button */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        {/* Mode Filter Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 mr-1">
            Allow modes:
          </span>
          {modeFilterOptions.map((mode) => {
            const Icon = mode.icon;
            const active = allowedModes.includes(mode.id);
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => toggleMode(mode.id)}
                aria-pressed={active}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl border text-xs sm:text-sm font-medium inline-flex items-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-blue-600 border-blue-600 text-white'
                    : 'bg-slate-50 dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{mode.label}</span>
              </button>
            );
          })}
        </div>

        {/* Sort Chips */}
        <div className="flex flex-wrap items-center gap-3">
          <div
            role="group"
            aria-label="Sort route results"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
          >
            {sortOptions.map((option) => (
              <button
                key={option.id}
                type="button"
                onClick={() => handleSortChange(option.id)}
                className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                  sortBy === option.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>

          {compareIds.length >= 2 && (
            <button
              type="button"
              onClick={() => setShowCompareModal(true)}
              className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Columns3 className="w-4 h-4" aria-hidden="true" />
              <span>Compare ({compareIds.length})</span>
            </button>
          )}
        </div>
      </div>

      {/* Error State */}
      {errorMsg && (
        <div className="bg-orange-50 dark:bg-orange-950/40 border border-orange-200 dark:border-orange-800 rounded-2xl p-5 flex items-start gap-3">
          <AlertCircle
            className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <h3 className="text-sm font-semibold text-orange-900 dark:text-orange-200">
              Could not calculate routes
            </h3>
            <p className="mt-1 text-sm text-orange-800 dark:text-orange-300">{errorMsg}</p>
          </div>
        </div>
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
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-8 sm:p-10 text-center">
            <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
              <MapPinOff className="w-6 h-6" aria-hidden="true" />
            </div>
            <h3 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
              No route found for this selection
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
              {allowedModes.length === 0
                ? 'All transport modes are turned off. Enable at least one mode (Bus, Train, or Metro) above.'
                : 'No transit stops were found within 1 km of one of your chosen points, or no path exists with your current mode filters.'}
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              {allowedModes.length < 3 && (
                <button
                  type="button"
                  onClick={() => {
                    const all = ['bus', 'train', 'metro'];
                    setAllowedModes(all);
                    updateJourney({ allowedModes: all });
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
                >
                  Enable all transport modes
                </button>
              )}
              <Link
                to="/plan"
                className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center transition-colors"
              >
                Try a nearby stop
              </Link>
            </div>
          </div>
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
