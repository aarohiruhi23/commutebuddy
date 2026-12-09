import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Bus,
  Clock,
  Footprints,
  IndianRupee,
  Route,
  TrainFront,
  TramFront,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getBackupJourneys } from '../services/alternativeRoutesService';

const modeIcons = {
  bus: Bus,
  train: TrainFront,
  metro: TramFront,
  walk: Footprints,
};

export default function BackupJourneysCard({
  origin,
  destination,
  avoidBusNumber = 'Bus 56',
  disruptionReason = null,
}) {
  const navigate = useNavigate();
  const { updateJourney } = useApp();
  const [backups, setBackups] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    getBackupJourneys({
      from: origin,
      to: destination,
      avoidBusNumber,
      limit: 3,
    })
      .then((results) => {
        if (active) setBackups(results);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [origin?.lat, origin?.lng, destination?.lat, destination?.lng, avoidBusNumber]);

  const handleOpenBackup = (journeyObj) => {
    updateJourney({ selectedJourney: journeyObj });
    navigate('/route-details', { state: { journeyData: journeyObj } });
  };

  return (
    <section
      aria-labelledby="backup-journeys-heading"
      className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
        disruptionReason
          ? 'bg-orange-50/50 dark:bg-orange-950/20 border-orange-200 dark:border-orange-800'
          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-orange-700 dark:text-orange-400">
            {disruptionReason
              ? disruptionReason.label
              : `Backup options if ${avoidBusNumber} is full`}
          </p>
          <h3
            id="backup-journeys-heading"
            className="mt-0.5 font-display text-lg font-bold text-slate-900 dark:text-white"
          >
            Alternative Backup Journeys
          </h3>
        </div>
        <Route className="w-5 h-5 text-blue-600 dark:text-blue-400 shrink-0" aria-hidden="true" />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-28 rounded-xl bg-slate-100 dark:bg-slate-800 animate-pulse"
            />
          ))}
        </div>
      ) : backups.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {backups.map((alt) => {
            const transitLegs = alt.legs.filter((l) => l.mode !== 'walk');
            const PrimaryIcon = modeIcons[transitLegs[0]?.mode] || Bus;
            return (
              <div
                key={alt.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between gap-3"
              >
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                    <PrimaryIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{alt.backupTag}</span>
                  </span>
                  <h4 className="font-display text-sm font-bold text-slate-900 dark:text-white">
                    {alt.title}
                  </h4>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-slate-600 dark:text-slate-300 font-mono-tabular">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                      {alt.totalDurationMin} mins
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <IndianRupee className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />₹
                      {alt.totalCost}
                    </span>
                    <span>{alt.changes === 0 ? 'Direct' : `${alt.changes} change`}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleOpenBackup(alt)}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>View backup route</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-slate-600 dark:text-slate-300">
          No alternative routes found for this stop pair. Try searching from the Route Planner.
        </p>
      )}
    </section>
  );
}
