import { memo } from 'react';
import {
  ArrowRight,
  Bus,
  Check,
  ChevronRight,
  Clock,
  Footprints,
  IndianRupee,
  Repeat,
  TrainFront,
  TramFront,
} from 'lucide-react';

const modeConfig = {
  bus: { icon: Bus, label: 'Bus' },
  train: { icon: TrainFront, label: 'Train' },
  metro: { icon: TramFront, label: 'Metro' },
  walk: { icon: Footprints, label: 'Walk' },
};

export function formatTimeWindow(
  totalDurationMin,
  timeMode = 'Depart now',
  selectedTime = '08:30'
) {
  const now = new Date();
  let startMinutes = now.getHours() * 60 + now.getMinutes();

  if (timeMode !== 'Depart now' && selectedTime) {
    const [hh, mm] = selectedTime.split(':').map(Number);
    if (!Number.isNaN(hh) && !Number.isNaN(mm)) {
      startMinutes = hh * 60 + mm;
    }
  }

  let depMinutes = startMinutes;
  let arrMinutes = startMinutes + totalDurationMin;

  if (timeMode === 'Arrive by') {
    arrMinutes = startMinutes;
    depMinutes = (startMinutes - totalDurationMin + 1440) % 1440;
  }

  const fmt = (mins) => {
    const wrapped = ((mins % 1440) + 1440) % 1440;
    const h = Math.floor(wrapped / 60);
    const m = wrapped % 60;
    const suffix = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${suffix}`;
  };

  return `${fmt(depMinutes)} – ${fmt(arrMinutes)}`;
}

function RouteCard({
  journey,
  timeMode = 'Depart now',
  selectedTime = '08:30',
  isSelected = false,
  isCompared = false,
  compareDisabled = false,
  onToggleCompare,
  onSelect,
}) {
  const transitLegs = journey.legs.filter((leg) => leg.mode !== 'walk');
  const title =
    transitLegs.length > 0
      ? transitLegs.map((leg) => leg.routeName).join(' + ')
      : 'Direct Walking Route';

  const firstBoarding = transitLegs[0]?.from?.name || journey.legs[0]?.from?.name;
  const timeWindow = formatTimeWindow(journey.totalDurationMin, timeMode, selectedTime);

  return (
    <article
      className={`bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 transition-all border ${
        isSelected
          ? 'border-blue-600 ring-1 ring-blue-600/20 shadow-sm'
          : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400 font-mono-tabular">
            {timeWindow}
            {firstBoarding ? ` · Board at ${firstBoarding}` : ''}
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
            {title}
          </h3>
        </div>

        {onToggleCompare && (
          <button
            type="button"
            onClick={() => onToggleCompare(journey.id)}
            disabled={!isCompared && compareDisabled}
            aria-pressed={isCompared}
            className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-xs font-medium inline-flex items-center gap-1.5 transition-colors disabled:opacity-45 ${
              isCompared
                ? 'bg-blue-50 border-blue-600 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300'
                : 'bg-white dark:bg-slate-950 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <span
              className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                isCompared
                  ? 'bg-blue-600 border-blue-600 text-white'
                  : 'border-slate-400 dark:border-slate-500'
              }`}
            >
              {isCompared && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
            </span>
            <span>Compare</span>
          </button>
        )}
      </div>

      {/* Sequential transport mode icons */}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        {journey.legs.map((leg, idx) => {
          const item = modeConfig[leg.mode] || modeConfig.bus;
          const Icon = item.icon;
          const label = leg.mode === 'walk' ? `Walk (${leg.durationMin}m)` : leg.routeName;
          return (
            <div key={`${journey.id}_leg_${idx}`} className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium ${
                  leg.mode === 'walk'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    : 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </span>
              {idx < journey.legs.length - 1 && (
                <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>

      {/* Metrics row + Select action */}
      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-700 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white tabular-nums">
            <Clock
              className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0"
              aria-hidden="true"
            />
            {journey.totalDurationMin} mins
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <IndianRupee className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            {journey.totalCost}
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Footprints className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            {journey.walkingDistanceM} m walk
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Repeat className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            {journey.changes === 0
              ? 'Direct (0 changes)'
              : `${journey.changes} ${journey.changes === 1 ? 'change' : 'changes'}`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => onSelect(journey)}
          className="w-full sm:w-auto min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <span>Select</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </article>
  );
}

export default memo(RouteCard);
