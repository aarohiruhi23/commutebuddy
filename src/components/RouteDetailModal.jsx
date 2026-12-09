import { Bookmark, Bus, Footprints, Navigation, TrainFront, TramFront, X } from 'lucide-react';
import { useEffect } from 'react';
import BusStatusBadge from './BusStatusBadge';
import { Button, IconButton } from './ui';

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B0912]/80 backdrop-blur-md p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-xl bg-[#120F1C] border border-[rgba(168,85,247,0.34)] rounded-t-3xl sm:rounded-3xl shadow-[0_24px_64px_rgba(5,3,10,0.95)] max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(168,85,247,0.18)] flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#C084FC] font-mono-tabular">
              {from} → {to} · {route.durationMinutes} mins · ₹{route.costInr}
            </p>
            <h2
              id="route-detail-title"
              className="mt-0.5 font-display text-lg font-bold text-[#F5F0FF]"
            >
              {route.code}: {route.title}
            </h2>
          </div>
          <IconButton label="Close route details" variant="surface" onClick={onClose}>
            <X className="w-5 h-5" aria-hidden="true" />
          </IconButton>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[rgba(168,85,247,0.16)]">
            <div className="text-sm text-[#F5F0FF]/75">
              <span className="font-semibold text-[#F5F0FF]">Boarding Stop:</span>{' '}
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
                      className="absolute left-5 top-11 bottom-0 w-px bg-[rgba(168,85,247,0.28)]"
                    />
                  )}
                  <div
                    className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                      step.mode === 'walk'
                        ? 'bg-[#0B0912] border-dashed border-[rgba(168,85,247,0.3)] text-[#F5F0FF]/75'
                        : 'bg-[#231C33] border-[rgba(192,132,252,0.38)] text-[#C084FC]'
                    }`}
                  >
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="flex-1 pb-2">
                    <p className="text-xs font-semibold text-[#C084FC]">{step.pointLabel}</p>
                    <h3 className="mt-0.5 text-sm font-bold text-[#F5F0FF]">{step.title}</h3>
                    <p className="mt-1 text-sm text-[#F5F0FF]/75">{step.detail}</p>
                    <p className="mt-1.5 text-xs text-[#F5F0FF]/55 font-mono-tabular">
                      {step.duration} · {step.distance}
                      {step.fare ? ` · Fare ${step.fare}` : ''}
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        <div className="px-6 py-4 border-t border-[rgba(168,85,247,0.18)] bg-[#1A1527]/70 flex flex-wrap items-center justify-end gap-3">
          <Button
            variant="secondary"
            onClick={() => onSaveRoute(route)}
            disabled={isSaved}
            leftIcon={<Bookmark className="w-4 h-4" aria-hidden="true" />}
          >
            {isSaved ? 'Saved' : 'Save Route'}
          </Button>
          <Button
            onClick={() => onTrackBus(route)}
            leftIcon={<Navigation className="w-4 h-4" aria-hidden="true" />}
          >
            Track Live Bus
          </Button>
        </div>
      </div>
    </div>
  );
}
