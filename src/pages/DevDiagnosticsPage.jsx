import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Play } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import transitData from '../data/transitData.json';
import { getRoutes } from '../services/transitProvider';

export default function DevDiagnosticsPage() {
  const [journeys, setJourneys] = useState([]);
  const [running, setRunning] = useState(false);

  const runSalkiaToEsplanade = async () => {
    setRunning(true);
    try {
      const results = await getRoutes({
        from: { name: 'Salkia', lat: 22.6032, lng: 88.3471 },
        to: { name: 'Esplanade', lat: 22.5649, lng: 88.3519 },
        departAt: 'now',
        preferences: { sortBy: 'fastest', allowedModes: ['bus', 'train', 'metro'] },
      });
      setJourneys(results);
    } finally {
      setRunning(false);
    }
  };

  useEffect(() => {
    runSalkiaToEsplanade();
  }, []);

  const assertions = [
    {
      label: 'Dataset includes 40+ stops',
      pass: transitData.stops.length >= 40,
      detail: `${transitData.stops.length} stops loaded`,
    },
    {
      label: 'Includes 6+ buses, 2 trains, 1 metro',
      pass:
        transitData.routes.filter((r) => r.mode === 'bus').length >= 6 &&
        transitData.routes.filter((r) => r.mode === 'train').length >= 2 &&
        transitData.routes.filter((r) => r.mode === 'metro').length >= 1,
      detail: `${transitData.routes.length} total routes`,
    },
    {
      label: 'Salkia → Esplanade returns >= 3 journeys',
      pass: journeys.length >= 3,
      detail: `${journeys.length} journeys returned`,
    },
    {
      label: 'Every journey matches fixed provider schema',
      pass:
        journeys.length > 0 &&
        journeys.every(
          (j) =>
            j.id &&
            typeof j.totalDurationMin === 'number' &&
            typeof j.totalCost === 'number' &&
            typeof j.walkingDistanceM === 'number' &&
            typeof j.changes === 'number' &&
            Array.isArray(j.legs)
        ),
      detail: 'Validated schema fields',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <PublicNavbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline mb-2"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to CommuteBuddy</span>
            </Link>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Routing Engine Dev Diagnostics
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Sample verification run for Salkia (22.6032, 88.3471) → Esplanade (22.5649, 88.3519)
            </p>
          </div>
          <button
            type="button"
            onClick={runSalkiaToEsplanade}
            disabled={running}
            className="min-h-[44px] px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <Play className="w-4 h-4" aria-hidden="true" />
            <span>{running ? 'Running...' : 'Re-run Test'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {assertions.map((item) => (
            <div
              key={item.label}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-4 flex items-start gap-3"
            >
              <CheckCircle2
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  item.pass ? 'text-emerald-600' : 'text-orange-600'
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  {item.label}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono-tabular">
                  {item.detail}
                </p>
              </div>
            </div>
          ))}
        </div>

        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 overflow-hidden">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white mb-3">
            getRoutes Output (Salkia → Esplanade)
          </h2>
          <pre className="text-xs font-mono-tabular bg-slate-950 text-slate-100 p-4 rounded-xl overflow-x-auto max-h-[480px]">
            {JSON.stringify(journeys, null, 2)}
          </pre>
        </section>
      </main>
    </div>
  );
}
