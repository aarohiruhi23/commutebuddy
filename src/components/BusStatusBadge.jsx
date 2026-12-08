import { AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function BusStatusBadge({ status = 'On time', compact = false }) {
  const isDelayed = status.toLowerCase() === 'delayed';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-medium whitespace-nowrap shrink-0 rounded-md ${
        compact ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs'
      } ${
        isDelayed
          ? 'bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800/70'
          : 'bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800/70'
      }`}
    >
      {isDelayed ? (
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{isDelayed ? 'Delayed' : 'On time'}</span>
    </span>
  );
}
