import { useEffect } from 'react';
import { ArrowRight, X } from 'lucide-react';

export default function CompareRoutesModal({ journeys, onClose, onSelectJourney }) {
  useEffect(() => {
    if (!journeys || journeys.length === 0) return undefined;
    const handleKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [journeys, onClose]);

  if (!journeys || journeys.length === 0) return null;

  const getTitle = (j) => {
    const transit = j.legs.filter((l) => l.mode !== 'walk');
    return transit.length > 0 ? transit.map((l) => l.routeName).join(' + ') : 'Direct Walk';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="compare-routes-title"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/60 backdrop-blur-sm p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-4xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-2xl shadow-xl max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-4">
          <div>
            <h2
              id="compare-routes-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              Compare Routes Side-by-Side
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comparing {journeys.length} selected journey options
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comparison table"
            className="min-h-[40px] min-w-[40px] rounded-xl flex items-center justify-center text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[540px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800">
                <th className="py-3 pr-4 text-xs font-semibold text-slate-500 dark:text-slate-400 w-36">
                  Metric
                </th>
                {journeys.map((j) => (
                  <th
                    key={j.id}
                    className="py-3 px-4 text-sm font-display font-bold text-slate-900 dark:text-white"
                  >
                    {getTitle(j)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
              <tr>
                <td className="py-3.5 pr-4 font-medium text-slate-600 dark:text-slate-300">
                  Duration
                </td>
                {journeys.map((j) => (
                  <td
                    key={`${j.id}_dur`}
                    className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white tabular-nums"
                  >
                    {j.totalDurationMin} mins
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-medium text-slate-600 dark:text-slate-300">
                  Approx. Cost
                </td>
                {journeys.map((j) => (
                  <td
                    key={`${j.id}_cost`}
                    className="py-3.5 px-4 font-semibold text-slate-900 dark:text-white tabular-nums"
                  >
                    ₹{j.totalCost}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-medium text-slate-600 dark:text-slate-300">
                  Walking
                </td>
                {journeys.map((j) => (
                  <td
                    key={`${j.id}_walk`}
                    className="py-3.5 px-4 text-slate-700 dark:text-slate-200 tabular-nums"
                  >
                    {j.walkingDistanceM} m
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-medium text-slate-600 dark:text-slate-300">
                  Changes
                </td>
                {journeys.map((j) => (
                  <td
                    key={`${j.id}_chg`}
                    className="py-3.5 px-4 text-slate-700 dark:text-slate-200 tabular-nums"
                  >
                    {j.changes === 0 ? 'Direct (0)' : j.changes}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-medium text-slate-600 dark:text-slate-300">
                  Modes
                </td>
                {journeys.map((j) => (
                  <td
                    key={`${j.id}_modes`}
                    className="py-3.5 px-4 text-xs text-slate-600 dark:text-slate-300"
                  >
                    {j.legs.map((l) => (l.mode === 'walk' ? 'Walk' : l.routeName)).join(' > ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-4 pr-4" />
                {journeys.map((j) => (
                  <td key={`${j.id}_act`} className="py-4 px-4">
                    <button
                      type="button"
                      onClick={() => onSelectJourney(j)}
                      className="min-h-[40px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                    >
                      <span>View Route</span>
                      <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
