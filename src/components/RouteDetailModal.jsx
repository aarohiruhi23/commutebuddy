import { Bookmark, Bus, Footprints, Navigation, TrainFront, TramFront, X } from 'lucide-react';
import { useEffect } from 'react';
import BusStatusBadge from './BusStatusBadge';

const stepIcons = {
  walk: Footprints,
  bus: Bus,
  train: TrainFront,
  metro: TramFront,
};

export default function RouteDetailModal({
  route,
  from,
  to,
  onClose,
  onTrackBus,
  onSaveRoute,
  isSaved,
}) {
  useEffect(() => {
    if (!route) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [route, onClose]);

  if (!route) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="route-detail-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {from} → {to} · {route.durationMinutes} mins · ₹{route.costInr}
            </p>
            <h2
              id="route-detail-title"
              className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              {route.code}: {route.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close route details"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-slate-800">
            <div className="text-sm text-slate-600 dark:text-slate-300">
              <span className="font-medium text-slate-900 dark:text-white">Boarding Stop:</span>{' '}
              {route.boardingStop}
            </div>
            <BusStatusBadge status={route.status} />
          </div>

          <ol className="space-y-4">
            {route.steps.map((step, index) => {
              const Icon = stepIcons[step.mode] || Bus;
              const isLast = index === route.steps.length - 1;
              return (
                <li key={step.id} className="relative flex gap-4">
                  {!isLast && (
                    <span
                      aria-hidden="true"
                      className="absolute left-5 top-11 bottom-0 w-px bg-slate-200 dark:bg-slate-700"
                    />
                  )}
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      step.mode === 'walk'
                        ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                        : 'bg-blue-50 text-blue-600 dark:bg-blue-950/70 dark:text-blue-400'
                    }`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="flex-1 pb-2">
                    <p className="text-xs font-medium text-blue-600 dark:text-blue-400">
                      {step.pointLabel}
                    </p>
                    <h3 className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white">
                      {step.title}
                    </h3>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                      {step.detail}
                    </p>
                    <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 font-mono-tabular">
                      {step.duration} · {step.distance}
                      {step.fare ? ` · Fare ${step.fare}` : ''}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80 flex flex-wrap items-center justify-end gap-3">
          <button
            type="button"
            onClick={() => onSaveRoute(route)}
            disabled={isSaved}
            className="min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 disabled:opacity-60 inline-flex items-center gap-2 transition-colors"
          >
            <Bookmark className="w-4 h-4" aria-hidden="true" />
            <span>{isSaved ? 'Saved' : 'Save Route'}</span>
          </button>
          <button
            type="button"
            onClick={() => onTrackBus(route)}
            className="min-h-[44px] px-5 py-2 rounded-xl text-sm font-medium bg-blue-600 hover:bg-blue-700 text-white inline-flex items-center gap-2 transition-colors"
          >
            <Navigation className="w-4 h-4" aria-hidden="true" />
            <span>Track Live Bus</span>
          </button>
        </div>
      </div>
    </div>
  );
}
