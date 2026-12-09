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
import { Button } from './ui';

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
          ? 'bg-[#231C33] border-2 border-[#C084FC]/60 shadow-[0_0_28px_-8px_rgba(168,85,247,0.55)]'
          : 'bg-[#120F1C] border-[rgba(168,85,247,0.2)]'
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#C084FC]">
            {disruptionReason
              ? disruptionReason.label
              : `Backup options if ${avoidBusNumber} is full`}
          </p>
          <h3
            id="backup-journeys-heading"
            className="mt-0.5 font-display text-lg font-bold text-[#F5F0FF]"
          >
            Alternative Backup Journeys
          </h3>
        </div>
        <Route className="w-5 h-5 text-[#C084FC] shrink-0" aria-hidden="true" />
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {[1, 2, 3].map((idx) => (
            <div key={idx} className="h-28 rounded-xl cb-shimmer" />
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
                className="bg-[#120F1C] border border-[rgba(168,85,247,0.22)] rounded-xl p-4 flex flex-col justify-between gap-3 hover:border-[#C084FC]/60 transition-colors"
              >
                <div className="space-y-1.5">
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#C084FC]">
                    <PrimaryIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{alt.backupTag}</span>
                  </span>
                  <h4 className="font-display text-sm font-bold text-[#F5F0FF]">{alt.title}</h4>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-[#F5F0FF]/70 font-mono-tabular">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
                      {alt.totalDurationMin} mins
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <IndianRupee className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />₹
                      {alt.totalCost}
                    </span>
                    <span>{alt.changes === 0 ? 'Direct' : `${alt.changes} change`}</span>
                  </div>
                </div>

                <Button
                  size="sm"
                  fullWidth
                  onClick={() => handleOpenBackup(alt)}
                  rightIcon={<ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />}
                >
                  View backup route
                </Button>
              </div>
            );
          })}
        </div>
      ) : (
        <p className="text-sm text-[#F5F0FF]/70">
          No alternative routes found for this stop pair. Try searching from the Route Planner.
        </p>
      )}
    </section>
  );
}
