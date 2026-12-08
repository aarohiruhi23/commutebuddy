import { ArrowRight, Bus, Clock, Footprints, IndianRupee, Repeat, TrainFront, TramFront } from 'lucide-react';
import BusStatusBadge from './BusStatusBadge';

const modeIconMap = {
  bus: { icon: Bus, label: 'Bus' },
  train: { icon: TrainFront, label: 'Train' },
  metro: { icon: TramFront, label: 'Metro' },
  walk: { icon: Footprints, label: 'Walk' },
};

export default function RouteCard({ route, isSelected, onSelect, onViewDetails }) {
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
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
            {route.code} · Next departure in {route.nextDeparture}
          </p>
          <h2 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
            {route.title}
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
            {route.summary}
          </p>
        </div>
        <BusStatusBadge status={route.status} />
      </div>

      {/* Transport mode chain */}
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
        {route.modes.map((mode, idx) => {
          const item = modeIconMap[mode] || modeIconMap.bus;
          const Icon = item.icon;
          const label = route.modeLabels[idx] || item.label;
          return (
            <div key={`${route.id}_mode_${idx}`} className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200">
                <Icon className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
                <span>{label}</span>
              </span>
              {idx < route.modes.length - 1 && (
                <ArrowRight className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>

      {/* Key metrics row with tabular numerals */}
      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-slate-700 dark:text-slate-300">
          <span className="inline-flex items-center gap-1.5 font-semibold text-slate-900 dark:text-white tabular-nums">
            <Clock className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
            {route.durationMinutes} mins
          </span>
          <span className="inline-flex items-center gap-1 tabular-nums">
            <IndianRupee className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            {route.costInr} approx.
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Footprints className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            {route.walkingMeters} m walk
          </span>
          <span className="inline-flex items-center gap-1.5 tabular-nums">
            <Repeat className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
            {route.changes === 0 ? 'Direct (0 changes)' : `${route.changes} ${route.changes === 1 ? 'change' : 'changes'}`}
          </span>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => onViewDetails(route)}
            className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 rounded-xl transition-colors whitespace-nowrap"
          >
            Step-by-step
          </button>
          <button
            type="button"
            onClick={() => onSelect(route)}
            className={`flex-1 sm:flex-initial min-h-[44px] px-5 py-2 text-sm font-medium rounded-xl transition-colors whitespace-nowrap ${
              isSelected
                ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                : 'bg-blue-600 hover:bg-blue-700 text-white'
            }`}
          >
            {isSelected ? 'Selected' : 'Select'}
          </button>
        </div>
      </div>
    </article>
  );
}
