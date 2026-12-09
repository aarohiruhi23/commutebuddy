import { useEffect } from 'react';
import { ArrowRight, X } from 'lucide-react';
import { Button, IconButton } from './ui';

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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B0912]/80 backdrop-blur-md p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-4xl bg-[#120F1C] border border-[rgba(168,85,247,0.34)] rounded-t-3xl sm:rounded-3xl shadow-[0_24px_64px_rgba(5,3,10,0.95)] max-h-[88vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[rgba(168,85,247,0.18)] flex items-center justify-between gap-4">
          <div>
            <h2 id="compare-routes-title" className="font-display text-lg font-bold text-[#F5F0FF]">
              Compare Routes Side-by-Side
            </h2>
            <p className="text-xs text-[#F5F0FF]/65">
              Comparing {journeys.length} selected journey options
            </p>
          </div>
          <IconButton label="Close comparison table" variant="surface" onClick={onClose}>
            <X className="w-5 h-5" aria-hidden="true" />
          </IconButton>
        </div>

        <div className="p-5 sm:p-6 overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[540px]">
            <thead>
              <tr className="border-b border-[rgba(168,85,247,0.2)]">
                <th className="py-3 pr-4 text-xs font-semibold text-[#C084FC] w-36">Metric</th>
                {journeys.map((j) => (
                  <th
                    key={j.id}
                    className="py-3 px-4 text-sm font-display font-bold text-[#F5F0FF]"
                  >
                    {getTitle(j)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[rgba(168,85,247,0.14)] text-sm">
              <tr>
                <td className="py-3.5 pr-4 font-medium text-[#F5F0FF]/70">Duration</td>
                {journeys.map((j) => (
                  <td
                    key={`${j.id}_dur`}
                    className="py-3.5 px-4 font-bold text-[#F5F0FF] tabular-nums"
                  >
                    {j.totalDurationMin} mins
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-medium text-[#F5F0FF]/70">Approx. Cost</td>
                {journeys.map((j) => (
                  <td
                    key={`${j.id}_cost`}
                    className="py-3.5 px-4 font-bold text-[#F5F0FF] tabular-nums"
                  >
                    ₹{j.totalCost}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-medium text-[#F5F0FF]/70">Walking</td>
                {journeys.map((j) => (
                  <td key={`${j.id}_walk`} className="py-3.5 px-4 text-[#F5F0FF]/85 tabular-nums">
                    {j.walkingDistanceM} m
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-medium text-[#F5F0FF]/70">Changes</td>
                {journeys.map((j) => (
                  <td key={`${j.id}_chg`} className="py-3.5 px-4 text-[#F5F0FF]/85 tabular-nums">
                    {j.changes === 0 ? 'Direct (0)' : j.changes}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-3.5 pr-4 font-medium text-[#F5F0FF]/70">Modes</td>
                {journeys.map((j) => (
                  <td key={`${j.id}_modes`} className="py-3.5 px-4 text-xs text-[#C084FC]">
                    {j.legs.map((l) => (l.mode === 'walk' ? 'Walk' : l.routeName)).join(' > ')}
                  </td>
                ))}
              </tr>
              <tr>
                <td className="py-4 pr-4" />
                {journeys.map((j) => (
                  <td key={`${j.id}_act`} className="py-4 px-4">
                    <Button
                      size="sm"
                      onClick={() => onSelectJourney(j)}
                      rightIcon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
                      className="whitespace-nowrap"
                    >
                      View Route
                    </Button>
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
