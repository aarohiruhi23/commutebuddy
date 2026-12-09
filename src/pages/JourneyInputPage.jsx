import { Suspense, lazy, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ArrowUpDown,
  Clock,
  Loader2,
  LocateFixed,
  Map,
  MapPin,
  Navigation2,
  ShieldCheck,
  WifiOff,
} from 'lucide-react';
import LocationAutocomplete from '../components/LocationAutocomplete';
import SkeletonCard from '../components/SkeletonCard';
import { Badge, Button, Card, GlassPanel } from '../components/ui';
import { BRAND } from '../config/brand';
import { useApp } from '../context/AppContext';
import { reverseGeocode } from '../services/geocodingService';
import {
  getNearestStopInfo,
  getTransitDataStatus,
  loadTransitDataset,
  resolvePlaceToCoords,
} from '../services/transitProvider';

const MapLocationPicker = lazy(() => import('../components/MapLocationPicker'));

const timeModes = ['Depart now', 'Leave at', 'Arrive by'];

export default function JourneyInputPage() {
  const { journey, updateJourney, recentSearches, addRecentSearch } = useApp();
  const navigate = useNavigate();

  const [fromLoc, setFromLoc] = useState(
    journey.from || { name: 'Salkia', lat: 22.6032, lng: 88.3471 }
  );
  const [toLoc, setToLoc] = useState(
    journey.to || { name: 'Esplanade', lat: 22.5649, lng: 88.3519 }
  );
  const [timeMode, setTimeMode] = useState(journey.timeMode || 'Depart now');
  const [selectedTime, setSelectedTime] = useState(journey.selectedTime || '08:30');

  const [showMapPicker, setShowMapPicker] = useState(false);
  const [mapTarget, setMapTarget] = useState('from');
  const [showGeoExplain, setShowGeoExplain] = useState(false);
  const [geoLoading, setGeoLoading] = useState(false);
  const [geoNotice, setGeoNotice] = useState('');
  const [geoError, setGeoError] = useState('');
  const [formError, setFormError] = useState('');
  const [transitStatus, setTransitStatus] = useState(() => getTransitDataStatus());

  useEffect(() => {
    let active = true;
    loadTransitDataset().then(() => {
      if (active) setTransitStatus(getTransitDataStatus());
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSwap = () => {
    setFromLoc(toLoc);
    setToLoc(fromLoc);
    setGeoNotice('');
    setGeoError('');
    setFormError('');
  };

  // Real Browser Geolocation API with pre-prompt explanation & graceful fallback
  const handleConfirmCurrentLocation = () => {
    setShowGeoExplain(false);
    setGeoError('');
    setGeoNotice('');

    if (!navigator.geolocation) {
      setGeoError(
        'Geolocation is not supported by your browser. Try picking a location on the map.'
      );
      return;
    }

    setGeoLoading(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        try {
          const place = await reverseGeocode(latitude, longitude);
          setFromLoc({
            name: place.name,
            lat: latitude,
            lng: longitude,
          });
          setGeoNotice(`Current location detected: ${place.name}`);
        } catch {
          const nearest = getNearestStopInfo(latitude, longitude);
          const fallbackLabel =
            nearest && nearest.distanceM <= 2000
              ? `Near ${nearest.stop.name}`
              : `Current Location (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`;
          setFromLoc({
            name: fallbackLabel,
            lat: latitude,
            lng: longitude,
          });
          setGeoNotice(`Coordinates captured (${latitude.toFixed(4)}, ${longitude.toFixed(4)}).`);
        } finally {
          setGeoLoading(false);
        }
      },
      (err) => {
        setGeoLoading(false);
        if (err.code === err.PERMISSION_DENIED) {
          setGeoError(
            'Location permission denied. Enable location access in your browser, type a stop, or tap the map.'
          );
        } else {
          setGeoError(
            'Unable to detect your location right now. Please type a location or tap the map.'
          );
        }
      },
      { enableHighAccuracy: false, timeout: 8000 }
    );
  };

  const handleMapPick = async (target, lat, lng) => {
    setGeoError('');
    const nearest = getNearestStopInfo(lat, lng);
    const provisionalName =
      nearest && nearest.distanceM <= 500
        ? `${nearest.stop.name} (${lat.toFixed(3)}, ${lng.toFixed(3)})`
        : `Map Pin (${lat.toFixed(4)}, ${lng.toFixed(4)})`;

    const point = { name: provisionalName, lat, lng };
    if (target === 'from') {
      setFromLoc(point);
    } else {
      setToLoc(point);
    }

    try {
      const place = await reverseGeocode(lat, lng);
      const refined = { name: place.name, lat, lng };
      if (target === 'from') {
        setFromLoc(refined);
      } else {
        setToLoc(refined);
      }
    } catch {
      // Keep provisional coordinate/nearest-stop label on Nominatim failure
    }
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const resolvedFrom = fromLoc.lat != null ? fromLoc : resolvePlaceToCoords(fromLoc.name);
    const resolvedTo = toLoc.lat != null ? toLoc : resolvePlaceToCoords(toLoc.name);

    if (!fromLoc.name?.trim() || !toLoc.name?.trim()) {
      setFormError('Please enter both a starting location and a destination.');
      return;
    }

    const finalFrom = resolvedFrom || fromLoc;
    const finalTo = resolvedTo || toLoc;

    updateJourney({
      from: finalFrom,
      to: finalTo,
      timeMode,
      selectedTime,
    });
    addRecentSearch(finalFrom, finalTo);
    navigate('/routes');
  };

  const handleSelectRecent = (item) => {
    const resolvedFrom = item.fromLocation ||
      resolvePlaceToCoords(item.from) || { name: item.from, lat: null, lng: null };
    const resolvedTo = item.toLocation ||
      resolvePlaceToCoords(item.to) || { name: item.to, lat: null, lng: null };
    setFromLoc(resolvedFrom);
    setToLoc(resolvedTo);
    setFormError('');
    setGeoError('');
    setGeoNotice('');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#F5F0FF]">Plan Your Journey</h2>
          <p className="mt-1 text-sm text-[#F5F0FF]/70">
            Search any Kolkata location via OpenStreetMap, use GPS, or tap the map to find
            multi-modal bus, train, and metro routes.
          </p>
        </div>
        {transitStatus.source === 'supabase' ? (
          <Badge variant="solid" icon={<ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />}>
            Live Supabase schedule
          </Badge>
        ) : (
          transitStatus.offlineNotice && (
            <Badge
              variant="muted"
              title={transitStatus.reason || 'Using bundled transit timetable'}
              icon={<WifiOff className="w-3.5 h-3.5" aria-hidden="true" />}
            >
              Offline data
            </Badge>
          )
        )}
      </div>

      <GlassPanel
        as="form"
        strong
        onSubmit={handleSubmit}
        padding="p-5 sm:p-7"
        className="space-y-5"
      >
        <div className="relative space-y-4">
          <div className="rounded-2xl bg-[#0B0912]/70 border border-[rgba(168,85,247,0.2)] p-4">
            <LocationAutocomplete
              id="from-location"
              label="From"
              value={fromLoc}
              onChangeLocation={setFromLoc}
              placeholder="Search area, bus stop, or station (e.g., Salkia)"
              icon={MapPin}
              iconColorClass="text-[#C084FC]"
              rightAction={
                <button
                  type="button"
                  onClick={() => setShowGeoExplain(true)}
                  disabled={geoLoading}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C084FC] hover:underline min-h-[36px] disabled:opacity-60 cursor-pointer"
                >
                  {geoLoading ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                  )}
                  <span>{geoLoading ? 'Locating...' : 'Use my current location'}</span>
                </button>
              }
            />
          </div>

          {showGeoExplain && (
            <div
              role="region"
              aria-label="Location permission explanation"
              className="rounded-2xl bg-[#1A1527] border border-[rgba(192,132,252,0.42)] p-4 space-y-3 text-xs"
            >
              <div className="flex items-start gap-2.5 text-[#F5F0FF]">
                <ShieldCheck
                  className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p>
                  <strong>Why we ask for your location:</strong> {BRAND.name} checks your position
                  once to fill your starting stop and find nearby buses. Your coordinates are never
                  saved on our servers.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" onClick={handleConfirmCurrentLocation}>
                  Allow &amp; Detect Location
                </Button>
                <Button variant="secondary" size="sm" onClick={() => setShowGeoExplain(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          )}

          {geoNotice && <p className="text-xs font-medium text-[#C084FC] px-1">{geoNotice}</p>}
          {geoError && (
            <p className="text-xs font-medium text-[#C084FC] flex items-center gap-1.5 px-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{geoError}</span>
            </p>
          )}

          {/* Corridor Connector & Action Bar */}
          <div className="flex flex-wrap items-center justify-center gap-3 py-0.5">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap From and To locations"
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[rgba(168,85,247,0.3)] bg-[#1A1527] hover:bg-[#231C33] hover:border-[#C084FC]/60 text-xs font-semibold text-[#F5F0FF] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ArrowUpDown className="w-3.5 h-3.5 text-[#C084FC]" aria-hidden="true" />
              <span>Swap locations</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMapPicker((prev) => !prev)}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-[rgba(168,85,247,0.3)] bg-[#1A1527] hover:bg-[#231C33] hover:border-[#C084FC]/60 text-xs font-semibold text-[#C084FC] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Map className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showMapPicker ? 'Hide map picker' : 'Pick on map'}</span>
            </button>
          </div>

          <div className="rounded-2xl bg-[#0B0912]/70 border border-[rgba(168,85,247,0.2)] p-4">
            <LocationAutocomplete
              id="to-location"
              label="To"
              value={toLoc}
              onChangeLocation={setToLoc}
              placeholder="Search destination (e.g., Esplanade, Salt Lake, Park Street)"
              icon={Navigation2}
              iconColorClass="text-[#A855F7]"
            />
          </div>
        </div>

        {/* Interactive Map Picker */}
        {showMapPicker && (
          <div className="pt-4 border-t border-[rgba(168,85,247,0.18)] space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#F5F0FF]/75">
                Tap anywhere on the map to set your{' '}
                <strong className="text-[#F5F0FF]">{mapTarget === 'from' ? 'From' : 'To'}</strong>{' '}
                location:
              </p>
              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B0912] border border-[rgba(168,85,247,0.22)]">
                <button
                  type="button"
                  onClick={() => setMapTarget('from')}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    mapTarget === 'from'
                      ? 'bg-[#A855F7] text-[#0B0912]'
                      : 'text-[#F5F0FF]/75 hover:text-[#F5F0FF]'
                  }`}
                >
                  Set From
                </button>
                <button
                  type="button"
                  onClick={() => setMapTarget('to')}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    mapTarget === 'to'
                      ? 'bg-[#C084FC] text-[#0B0912]'
                      : 'text-[#F5F0FF]/75 hover:text-[#F5F0FF]'
                  }`}
                >
                  Set To
                </button>
              </div>
            </div>

            <Suspense fallback={<SkeletonCard rows={4} />}>
              <MapLocationPicker
                activeTarget={mapTarget}
                fromPoint={fromLoc}
                toPoint={toLoc}
                onPickLocation={handleMapPick}
              />
            </Suspense>
          </div>
        )}

        {/* Depart now / Leave at / Arrive by selector */}
        <div className="pt-4 border-t border-[rgba(168,85,247,0.18)] space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#F5F0FF]">
              <Clock className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
              <span>Travel Time</span>
            </span>

            <div
              role="group"
              aria-label="Travel time preference"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0B0912] border border-[rgba(168,85,247,0.22)]"
            >
              {timeModes.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTimeMode(mode)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    timeMode === mode
                      ? 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] shadow-sm'
                      : 'text-[#F5F0FF]/70 hover:text-[#F5F0FF]'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>

          {timeMode !== 'Depart now' && (
            <div className="flex items-center gap-3">
              <label
                htmlFor="journey-time-input"
                className="text-xs font-medium text-[#F5F0FF]/75 whitespace-nowrap"
              >
                {timeMode === 'Leave at' ? 'Departure time:' : 'Target arrival time:'}
              </label>
              <input
                id="journey-time-input"
                type="time"
                value={selectedTime}
                onChange={(e) => setSelectedTime(e.target.value)}
                className="min-h-[42px] px-3 py-1.5 rounded-xl border border-[rgba(168,85,247,0.28)] bg-[#0B0912] text-sm font-mono-tabular text-[#F5F0FF] focus:outline-none focus:ring-2 focus:ring-[#A855F7]"
              />
            </div>
          )}
        </div>

        {formError && (
          <p role="alert" className="text-xs font-semibold text-[#C084FC]">
            {formError}
          </p>
        )}

        <Button
          type="submit"
          size="lg"
          fullWidth
          rightIcon={<ArrowRight className="w-4 h-4" aria-hidden="true" />}
        >
          Find Routes
        </Button>
      </GlassPanel>

      {/* Recent Searches */}
      <section aria-labelledby="recent-searches-heading">
        <h3
          id="recent-searches-heading"
          className="font-display text-base font-bold text-[#F5F0FF] mb-3"
        >
          Recent Searches
        </h3>
        <Card padding="p-0" className="divide-y divide-[rgba(168,85,247,0.14)] overflow-hidden">
          {recentSearches.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectRecent(item)}
              className="w-full text-left px-5 py-4 hover:bg-[#1A1527] transition-colors flex items-center justify-between gap-4 min-h-[56px] cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Clock className="w-4 h-4 text-[#C084FC] shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[#F5F0FF] truncate">
                    {item.from} → {item.to}
                  </p>
                  <p className="text-xs text-[#F5F0FF]/60">{item.label}</p>
                </div>
              </div>
              <span className="text-xs font-semibold text-[#C084FC] whitespace-nowrap">Fill</span>
            </button>
          ))}
        </Card>
      </section>
    </div>
  );
}
