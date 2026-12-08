import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Navigation } from 'lucide-react';
import RouteCard from '../components/RouteCard';
import RouteDetailModal from '../components/RouteDetailModal';
import SkeletonCard from '../components/SkeletonCard';
import { useApp } from '../context/AppContext';
import { demoRoutes } from '../data/demoData';

const sortOptions = [
  { id: 'fastest', label: 'Fastest' },
  { id: 'cheapest', label: 'Cheapest' },
  { id: 'least-walking', label: 'Least walking' },
];

export default function RouteResultsPage() {
  const { journey, updateJourney, savedRoutes, addSavedRoute } = useApp();
  const navigate = useNavigate();

  const [sortBy, setSortBy] = useState('fastest');
  const [isLoading, setIsLoading] = useState(true);
  const [detailRoute, setDetailRoute] = useState(null);
  const [confirmationMessage, setConfirmationMessage] = useState('');

  // Brief realistic loading state when computing demo routes
  useEffect(() => {
    const timer = setTimeout(() => {
      setIsLoading(false);
    }, 350);
    return () => clearTimeout(timer);
  }, [journey.home, journey.destination]);

  const sortedRoutes = useMemo(() => {
    const list = [...demoRoutes];
    if (sortBy === 'fastest') {
      return list.sort((a, b) => a.durationMinutes - b.durationMinutes);
    }
    if (sortBy === 'cheapest') {
      return list.sort((a, b) => a.costInr - b.costInr);
    }
    if (sortBy === 'least-walking') {
      return list.sort((a, b) => a.walkingMeters - b.walkingMeters);
    }
    return list;
  }, [sortBy]);

  const handleSelectRoute = (route) => {
    updateJourney({ selectedRouteId: route.id });
    setConfirmationMessage(
      `${route.code} (${route.title}) selected. Ready to track live bus status.`
    );
  };

  const handleSaveRoute = (route) => {
    const alreadySaved = savedRoutes.some((r) => r.routeId === route.id);
    if (alreadySaved) return;
    addSavedRoute({
      name: `${route.title} (${journey.home})`,
      from: journey.home,
      to: journey.destination,
      summary: `${route.title} · ${route.durationMinutes} mins · ₹${route.costInr} · ${route.changes} ${
        route.changes === 1 ? 'change' : 'changes'
      }`,
      routeId: route.id,
      busNumber: route.modeLabels[0] || 'Bus 56',
      boardingStop: route.boardingStop,
    });
    setConfirmationMessage(`${route.code} added to your Saved Routes.`);
  };

  const handleTrackFromModal = (route) => {
    updateJourney({ selectedRouteId: route.id });
    setDetailRoute(null);
    navigate('/track');
  };

  return (
    <div className="space-y-6">
      {/* Header & Back Link */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/plan"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline mb-2"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Change journey</span>
          </Link>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            {journey.home} → {journey.destination}
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            3 demo transit options ·{' '}
            {journey.timeMode === 'Depart now'
              ? 'Departing now'
              : `${journey.timeMode} ${journey.selectedTime || ''}`}
          </p>
        </div>

        {/* Filter / Sort Chips */}
        <div
          role="group"
          aria-label="Sort route results"
          className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-800 self-start"
        >
          {sortOptions.map((option) => (
            <button
              key={option.id}
              type="button"
              onClick={() => setSortBy(option.id)}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap ${
                sortBy === option.id
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {confirmationMessage && (
        <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-sm font-medium text-emerald-800 dark:text-emerald-200">
            <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
            <span>{confirmationMessage}</span>
          </div>
          <Link
            to="/track"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
          >
            <Navigation className="w-4 h-4" aria-hidden="true" />
            <span>Track Bus 56 Now</span>
          </Link>
        </div>
      )}

      {/* Route Cards or Loading Skeletons */}
      <div className="space-y-4">
        {isLoading ? (
          <>
            <SkeletonCard rows={2} />
            <SkeletonCard rows={2} />
            <SkeletonCard rows={2} />
          </>
        ) : (
          sortedRoutes.map((route) => (
            <RouteCard
              key={route.id}
              route={route}
              isSelected={journey.selectedRouteId === route.id}
              onSelect={handleSelectRoute}
              onViewDetails={(r) => setDetailRoute(r)}
            />
          ))
        )}
      </div>

      <RouteDetailModal
        route={detailRoute}
        from={journey.home}
        to={journey.destination}
        onClose={() => setDetailRoute(null)}
        onTrackBus={handleTrackFromModal}
        onSaveRoute={handleSaveRoute}
        isSaved={detailRoute ? savedRoutes.some((r) => r.routeId === detailRoute.id) : false}
      />
    </div>
  );
}
