import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Play } from 'lucide-react';
import { PublicNavbar } from '../components/Navbar';
import { Button, Card } from '../components/ui';
import { BRAND } from '../config/brand';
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
    <div className="min-h-screen bg-[#0B0912] text-[#F5F0FF] cb-ambient-glow">
      <PublicNavbar />
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#C084FC] hover:text-[#F5F0FF] mb-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>Back to {BRAND.name}</span>
            </Link>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F5F0FF] tracking-tight">
              Routing Engine Dev Diagnostics
            </h1>
            <p className="text-sm text-[#F5F0FF]/70 mt-1">
              Sample verification run for Salkia (22.6032, 88.3471) → Esplanade (22.5649, 88.3519)
            </p>
          </div>
          <Button
            type="button"
            variant="primary"
            onClick={runSalkiaToEsplanade}
            loading={running}
            leftIcon={<Play className="w-4 h-4" aria-hidden="true" />}
          >
            {running ? 'Running...' : 'Re-run Test'}
          </Button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {assertions.map((item) => (
            <Card key={item.label} className="flex items-start gap-3">
              <CheckCircle2
                className={`w-5 h-5 shrink-0 mt-0.5 ${
                  item.pass ? 'text-[#C084FC]' : 'text-[#F5F0FF]/45'
                }`}
                aria-hidden="true"
              />
              <div>
                <p className="text-sm font-semibold text-[#F5F0FF]">{item.label}</p>
                <p className="text-xs text-[#F5F0FF]/65 mt-0.5 font-mono-tabular">{item.detail}</p>
              </div>
            </Card>
          ))}
        </div>

        <Card as="section" className="overflow-hidden">
          <h2 className="font-display text-base font-bold text-[#F5F0FF] mb-3">
            getRoutes Output (Salkia → Esplanade)
          </h2>
          <pre className="text-xs font-mono-tabular bg-[#0B0912] border border-[rgba(168,85,247,0.22)] text-[#F5F0FF]/90 p-4 rounded-xl overflow-x-auto max-h-[480px]">
            {JSON.stringify(journeys, null, 2)}
          </pre>
        </Card>
      </main>
    </div>
  );
}
