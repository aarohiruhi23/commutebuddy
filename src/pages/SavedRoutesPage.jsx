import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Bookmark, Check, MapPin, Navigation, Plus, Route, Star, Trash2, X } from 'lucide-react';
import { Badge, Button, Card, EmptyState, Input } from '../components/ui';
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
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#C084FC]">
            Commute Presets
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-[#F5F0FF] tracking-tight">
            Saved Routes
          </h2>
          <p className="mt-1 text-sm text-[#F5F0FF]/70">
            Reopen full multi-leg journeys in Route Details or pick your default regular trip.
          </p>
        </div>

        <Button
          type="button"
          variant={showAddForm ? 'secondary' : 'primary'}
          onClick={() => setShowAddForm((prev) => !prev)}
          leftIcon={
            showAddForm ? (
              <X className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Plus className="w-4 h-4" aria-hidden="true" />
            )
          }
          className="whitespace-nowrap"
        >
          <span>{showAddForm ? 'Cancel' : 'Add new route'}</span>
        </Button>
      </div>

      {/* Add New Route Form */}
      {showAddForm && (
        <Card variant="elevated" as="form" onSubmit={handleAddSubmit} className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-base sm:text-lg font-bold text-[#F5F0FF]">
              Save a New Trip
            </h3>
            <Badge variant="outline">Auto-computes legs</Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              id="saved-route-name"
              label="Trip Name"
              type="text"
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="e.g., Home to Work, Weekend Market"
            />

            <Input
              id="saved-route-bus"
              label="Preferred Transit"
              type="text"
              value={form.busNumber}
              onChange={(e) => setForm((p) => ({ ...p, busNumber: e.target.value }))}
              placeholder="e.g., Bus 56"
            />

            <Input
              id="saved-route-from"
              label="From"
              type="text"
              leftIcon={<MapPin className="w-4 h-4" aria-hidden="true" />}
              value={form.from}
              onChange={(e) => setForm((p) => ({ ...p, from: e.target.value }))}
            />

            <Input
              id="saved-route-to"
              label="To"
              type="text"
              leftIcon={<MapPin className="w-4 h-4" aria-hidden="true" />}
              value={form.to}
              onChange={(e) => setForm((p) => ({ ...p, to: e.target.value }))}
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-[#C084FC]/60 bg-[#231C33] px-3.5 py-2.5 text-xs font-medium text-[#F5F0FF]"
            >
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2.5 pt-1">
            <Button type="submit" variant="primary">
              Save Route
            </Button>
          </div>
        </Card>
      )}

      {/* Saved Routes List or Empty State */}
      {savedRoutes.length > 0 ? (
        <div className="space-y-3.5">
          {savedRoutes.map((route) => (
            <Card
              key={route.id}
              as="article"
              variant={route.isDefault ? 'elevated' : 'interactive'}
              className={
                route.isDefault
                  ? 'border-[#A855F7]/70 shadow-[0_0_32px_-12px_rgba(168,85,247,0.55)]'
                  : ''
              }
            >
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-[#F5F0FF]/65">
                    <span className="font-medium text-[#F5F0FF]/85">
                      {route.from} → {route.to}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Boarding: {route.boardingStop}</span>
                    {route.isDefault && (
                      <>
                        <span aria-hidden="true">·</span>
                        <Badge variant="solid">Default trip</Badge>
                      </>
                    )}
                  </div>
                  <h3 className="mt-1.5 font-display text-lg font-bold text-[#F5F0FF] truncate">
                    {route.name}
                  </h3>
                  <p className="mt-1 text-sm text-[#C084FC]/90 font-medium">{route.summary}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {route.isDefault ? (
                    <Badge
                      variant="outline"
                      icon={<Check className="w-3.5 h-3.5" aria-hidden="true" />}
                      className="min-h-[38px] px-3.5 rounded-xl"
                    >
                      Default
                    </Badge>
                  ) : (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={() => setDefaultSavedRoute(route.id)}
                      leftIcon={<Star className="w-3.5 h-3.5" aria-hidden="true" />}
                    >
                      Set as default
                    </Button>
                  )}

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    loading={openingId === route.id}
                    onClick={() => handleOpenInRouteDetails(route)}
                    leftIcon={<Route className="w-3.5 h-3.5" aria-hidden="true" />}
                  >
                    View Details
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    onClick={() => handleTrackRoute(route)}
                    leftIcon={<Navigation className="w-3.5 h-3.5" aria-hidden="true" />}
                  >
                    Track
                  </Button>

                  <button
                    type="button"
                    onClick={() => deleteSavedRoute(route.id)}
                    aria-label={`Delete ${route.name}`}
                    className="min-h-[38px] min-w-[38px] px-2.5 py-2 rounded-xl border border-[rgba(168,85,247,0.28)] bg-[#1A1527] hover:bg-[#231C33] hover:border-[#C084FC] text-[#F5F0FF]/70 hover:text-[#F5F0FF] inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <EmptyState
          icon={<Bookmark className="w-6 h-6" aria-hidden="true" />}
          title="No saved routes yet"
          description="Save your frequent journeys like Home to Work or Weekend Market to reopen full route directions in one tap."
          action={
            <div className="flex flex-wrap justify-center gap-3">
              <Button
                type="button"
                variant="primary"
                onClick={() => setShowAddForm(true)}
                leftIcon={<Plus className="w-4 h-4" aria-hidden="true" />}
              >
                Add your first route
              </Button>
              <Link
                to="/plan"
                className="min-h-[44px] px-5 py-2.5 rounded-xl border border-[rgba(168,85,247,0.34)] bg-[#1A1527] hover:bg-[#231C33] text-sm font-semibold text-[#F5F0FF] inline-flex items-center transition-colors"
              >
                Search routes
              </Link>
            </div>
          }
        />
      )}
    </div>
  );
}
