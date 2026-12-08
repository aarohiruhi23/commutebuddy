import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, Check, Loader2, Navigation, Plus, Route, Star, Trash2, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getRoutes } from '../services/transitProvider';

export default function SavedRoutesPage() {
  const {
    savedRoutes,
    addSavedRoute,
    deleteSavedRoute,
    setDefaultSavedRoute,
    updateJourney,
    setTrackingTarget,
  } = useApp();
  const navigate = useNavigate();

  const [showAddForm, setShowAddForm] = useState(false);
  const [openingId, setOpeningId] = useState(null);
  const [form, setForm] = useState({
    name: '',
    from: 'Salkia',
    to: 'Esplanade',
    busNumber: 'Bus 56',
    boardingStop: 'Salkia School Road',
  });
  const [error, setError] = useState('');

  const handleAddSubmit = async (event) => {
    event.preventDefault();
    if (!form.name.trim() || !form.from.trim() || !form.to.trim()) {
      setError('Please enter a route name, starting location, and destination.');
      return;
    }

    const computed = await getRoutes({
      from: form.from.trim(),
      to: form.to.trim(),
      preferences: { sortBy: 'fastest', allowedModes: ['bus', 'train', 'metro'] },
    });
    const bestJourney = computed[0] || null;
    const transitLegs = bestJourney?.legs?.filter((l) => l.mode !== 'walk') || [];

    addSavedRoute({
      name: form.name.trim(),
      from: form.from.trim(),
      to: form.to.trim(),
      fromLocation: bestJourney?.legs?.[0]?.from || null,
      toLocation: bestJourney?.legs?.[bestJourney.legs.length - 1]?.to || null,
      busNumber: transitLegs[0]?.routeName || form.busNumber.trim() || 'Bus 56',
      boardingStop: transitLegs[0]?.from?.name || form.boardingStop.trim() || form.from.trim(),
      summary: bestJourney
        ? `${transitLegs.map((l) => l.routeName).join(' + ') || 'Walk'} · ${bestJourney.totalDurationMin} mins · ₹${bestJourney.totalCost} · ${bestJourney.changes} changes`
        : `${form.busNumber.trim() || 'Bus 56'} · Custom saved trip`,
      journeyData: bestJourney,
    });

    setForm({
      name: '',
      from: 'Salkia',
      to: 'Esplanade',
      busNumber: 'Bus 56',
      boardingStop: 'Salkia School Road',
    });
    setError('');
    setShowAddForm(false);
  };

  const handleOpenInRouteDetails = async (route) => {
    if (route.journeyData) {
      updateJourney({ selectedJourney: route.journeyData });
      navigate('/route-details', { state: { journeyData: route.journeyData } });
      return;
    }

    setOpeningId(route.id);
    try {
      const results = await getRoutes({
        from: route.fromLocation || route.from,
        to: route.toLocation || route.to,
        preferences: { sortBy: 'fastest', allowedModes: ['bus', 'train', 'metro'] },
      });
      const matched = results[0] || null;
      if (matched) {
        updateJourney({ selectedJourney: matched });
        navigate('/route-details', { state: { journeyData: matched } });
      } else {
        updateJourney({
          from: route.fromLocation || { name: route.from, lat: null, lng: null },
          to: route.toLocation || { name: route.to, lat: null, lng: null },
        });
        navigate('/routes');
      }
    } finally {
      setOpeningId(null);
    }
  };

  const handleTrackRoute = (route) => {
    setTrackingTarget({
      busNumber: route.busNumber || 'Bus 56',
      boardingStopName: route.boardingStop || 'Salkia School Road',
      stopId: 'stop_1',
    });
    navigate('/track');
  };

  return (
    <div className="space-y-6 max-w-4xl mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Saved Routes
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Reopen full multi-leg journeys in Route Details or pick your default regular trip.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="min-h-[44px] px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap"
        >
          {showAddForm ? (
            <>
              <X className="w-4 h-4" aria-hidden="true" />
              <span>Cancel</span>
            </>
          ) : (
            <>
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add new route</span>
            </>
          )}
        </button>
      </div>

      {/* Add New Route Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddSubmit}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <h3 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Save a New Trip
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="saved-route-name"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                Trip Name
              </label>
              <input
                id="saved-route-name"
                type="text"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g., Home to Work, Weekend Market"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="saved-route-bus"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                Preferred Transit
              </label>
              <input
                id="saved-route-bus"
                type="text"
                value={form.busNumber}
                onChange={(e) => setForm((p) => ({ ...p, busNumber: e.target.value }))}
                placeholder="e.g., Bus 56"
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="saved-route-from"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                From
              </label>
              <input
                id="saved-route-from"
                type="text"
                value={form.from}
                onChange={(e) => setForm((p) => ({ ...p, from: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>

            <div>
              <label
                htmlFor="saved-route-to"
                className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1"
              >
                To
              </label>
              <input
                id="saved-route-to"
                type="text"
                value={form.to}
                onChange={(e) => setForm((p) => ({ ...p, to: e.target.value }))}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>

          {error && <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>}

          <div className="flex justify-end gap-2.5">
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
            >
              Save Route
            </button>
          </div>
        </form>
      )}

      {/* Saved Routes List or Empty State */}
      {savedRoutes.length > 0 ? (
        <div className="space-y-3.5">
          {savedRoutes.map((route) => (
            <article
              key={route.id}
              className={`bg-white dark:bg-slate-900 rounded-2xl p-5 sm:p-6 border transition-colors ${
                route.isDefault
                  ? 'border-blue-600 ring-1 ring-blue-600/15'
                  : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      {route.from} → {route.to}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Boarding: {route.boardingStop}</span>
                    {route.isDefault && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-blue-600 dark:text-blue-400">
                          Default trip
                        </span>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1 font-display text-lg font-bold text-slate-900 dark:text-white">
                    {route.name}
                  </h3>
                  <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
                    {route.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {route.isDefault ? (
                    <span className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 text-xs font-semibold inline-flex items-center gap-1.5">
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Default</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDefaultSavedRoute(route.id)}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
                    >
                      <Star className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Set as default</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleOpenInRouteDetails(route)}
                    disabled={openingId === route.id}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5 transition-colors"
                  >
                    {openingId === route.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Route className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>View Details</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleTrackRoute(route)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors"
                  >
                    <Navigation className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Track</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => deleteSavedRoute(route.id)}
                    aria-label={`Delete ${route.name}`}
                    className="min-h-[40px] min-w-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-red-50 dark:hover:bg-red-950/40 text-slate-500 hover:text-red-600 dark:text-slate-400 dark:hover:text-red-400 inline-flex items-center justify-center transition-colors"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-10 text-center">
          <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
            <Bookmark className="w-6 h-6" aria-hidden="true" />
          </div>
          <h3 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
            No saved routes yet
          </h3>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
            Save your frequent journeys like Home to Work or Weekend Market to reopen full route
            directions in one tap.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add your first route</span>
            </button>
            <Link
              to="/plan"
              className="min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center transition-colors"
            >
              Search routes
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
