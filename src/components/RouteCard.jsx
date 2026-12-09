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
import { Button } from './ui';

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
      className={`bg-[#120F1C] rounded-2xl p-5 sm:p-6 transition-all border ${
        isSelected
          ? 'border-[#C084FC] ring-1 ring-[#A855F7]/40 shadow-[0_0_28px_-10px_rgba(168,85,247,0.6)]'
          : 'border-[rgba(168,85,247,0.2)] hover:bg-[#1A1527] hover:border-[rgba(192,132,252,0.45)]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-[#C084FC]/90 font-mono-tabular">
            {timeWindow}
            {firstBoarding ? ` · Board at ${firstBoarding}` : ''}
          </p>
          <h3 className="mt-1 font-display text-lg font-bold text-[#F5F0FF]">{title}</h3>
        </div>

        {onToggleCompare && (
          <button
            type="button"
            onClick={() => onToggleCompare(journey.id)}
            disabled={!isCompared && compareDisabled}
            aria-pressed={isCompared}
            className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-45 cursor-pointer ${
              isCompared
                ? 'bg-[#231C33] border-[#C084FC] text-[#F5F0FF]'
                : 'bg-[#0B0912] border-[rgba(168,85,247,0.24)] text-[#F5F0FF]/75 hover:bg-[#1A1527] hover:text-[#F5F0FF]'
            }`}
          >
            <span
              className={`w-3.5 h-3.5 rounded flex items-center justify-center border ${
                isCompared
                  ? 'bg-[#A855F7] border-[#C084FC] text-[#0B0912]'
                  : 'border-[rgba(168,85,247,0.45)]'
              }`}
            >
              {isCompared && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
            </span>
            <span>Compare</span>
          </button>
        )}
      </div>

      {/* Sequential transport mode badges */}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-[#F5F0FF]">
        {journey.legs.map((leg, idx) => {
          const item = modeConfig[leg.mode] || modeConfig.bus;
          const Icon = item.icon;
          const label = leg.mode === 'walk' ? `Walk (${leg.durationMin}m)` : leg.routeName;
          return (
            <div key={`${journey.id}_leg_${idx}`} className="flex items-center gap-1.5">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold border ${
                  leg.mode === 'walk'
                    ? 'bg-[#0B0912] border-dashed border-[rgba(168,85,247,0.28)] text-[#F5F0FF]/75'
                    : 'bg-[#231C33] border-[rgba(192,132,252,0.34)] text-[#C084FC]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </span>
              {idx < journey.legs.length - 1 && (
                <ChevronRight
                  className="w-3.5 h-3.5 text-[#C084FC]/60 shrink-0"
                  aria-hidden="true"
                />
              )}
            </div>
          );
        })}
      </div>

      {/* Metrics row + Select action */}
      <div className="mt-5 pt-4 border-t border-[rgba(168,85,247,0.14)] flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#F5F0FF]/78">
          <span className="inline-flex items-center gap-1.5 font-bold text-[#F5F0FF] tabular-nums">
            <Clock className="w-4 h-4 text-[#C084FC] shrink-0" aria-hidden="true" />
            {journey.totalDurationMin} mins
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <IndianRupee className="w-3.5 h-3.5 text-[#C084FC]/80 shrink-0" aria-hidden="true" />
            {journey.totalCost}
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Footprints className="w-4 h-4 text-[#C084FC]/80 shrink-0" aria-hidden="true" />
            {journey.walkingDistanceM} m walk
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Repeat className="w-3.5 h-3.5 text-[#C084FC]/80 shrink-0" aria-hidden="true" />
            {journey.changes === 0
              ? 'Direct (0 changes)'
              : `${journey.changes} ${journey.changes === 1 ? 'change' : 'changes'}`}
          </span>
        </div>

        <Button
          onClick={() => onSelect(journey)}
          rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
          className="w-full sm:w-auto whitespace-nowrap"
        >
          Select
        </Button>
      </div>
    </article>
  );
}

export default memo(RouteCard);
