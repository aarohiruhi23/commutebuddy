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
          <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Plan Your Journey
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            Search any Kolkata location via OpenStreetMap, use GPS, or tap the map to find
            multi-modal bus, train, and metro routes.
          </p>
        </div>
        {transitStatus.source === 'supabase' ? (
          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800 whitespace-nowrap">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Live Supabase schedule</span>
          </span>
        ) : (
          transitStatus.offlineNotice && (
            <span
              title={transitStatus.reason || 'Using bundled transit timetable'}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-semibold bg-orange-50 text-orange-700 border border-orange-200 dark:bg-orange-950/50 dark:text-orange-300 dark:border-orange-800 whitespace-nowrap"
            >
              <WifiOff className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Offline data</span>
            </span>
          )
        )}
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5"
      >
        <div className="space-y-4">
          <LocationAutocomplete
            id="from-location"
            label="From"
            value={fromLoc}
            onChangeLocation={setFromLoc}
            placeholder="Search area, bus stop, or station (e.g., Salkia)"
            icon={MapPin}
            iconColorClass="text-blue-600 dark:text-blue-400"
            rightAction={
              <button
                type="button"
                onClick={() => setShowGeoExplain(true)}
                disabled={geoLoading}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline min-h-[32px] disabled:opacity-60"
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

          {showGeoExplain && (
            <div
              role="region"
              aria-label="Location permission explanation"
              className="rounded-xl bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 p-3.5 space-y-2.5 text-xs"
            >
              <div className="flex items-start gap-2 text-slate-800 dark:text-slate-100">
                <ShieldCheck
                  className="w-4 h-4 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p>
                  <strong>Why we ask for your location:</strong> CommuteBuddy checks your position
                  once to fill your starting stop and find nearby buses. Your coordinates are never
                  saved on our servers.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleConfirmCurrentLocation}
                  className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold"
                >
                  Allow &amp; Detect Location
                </button>
                <button
                  type="button"
                  onClick={() => setShowGeoExplain(false)}
                  className="min-h-[36px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                >
                  Cancel
                </button>
              </div>
            </div>
          )}

          {geoNotice && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400">{geoNotice}</p>
          )}
          {geoError && (
            <p className="text-xs text-orange-600 dark:text-orange-400 flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>{geoError}</span>
            </p>
          )}

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap From and To locations"
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Swap locations</span>
            </button>

            <button
              type="button"
              onClick={() => setShowMapPicker((prev) => !prev)}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-blue-600 dark:text-blue-400 inline-flex items-center gap-1.5 transition-colors"
            >
              <Map className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{showMapPicker ? 'Hide map picker' : 'Pick on map'}</span>
            </button>
          </div>

          <LocationAutocomplete
            id="to-location"
            label="To"
            value={toLoc}
            onChangeLocation={setToLoc}
            placeholder="Search destination (e.g., Esplanade, Salt Lake, Park Street)"
            icon={Navigation2}
            iconColorClass="text-emerald-600 dark:text-emerald-400"
          />
        </div>

        {/* Interactive Map Picker */}
        {showMapPicker && (
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                Tap anywhere on the map to set your{' '}
                <strong className="text-slate-900 dark:text-white">
                  {mapTarget === 'from' ? 'From' : 'To'}
                </strong>{' '}
                location:
              </p>
              <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setMapTarget('from')}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    mapTarget === 'from'
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Set From
                </button>
                <button
                  type="button"
                  onClick={() => setMapTarget('to')}
                  className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                    mapTarget === 'to'
                      ? 'bg-emerald-600 text-white'
                      : 'text-slate-600 dark:text-slate-300'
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
        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-200">
              <Clock className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Travel Time</span>
            </span>

            <div
              role="group"
              aria-label="Travel time preference"
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800"
            >
              {timeModes.map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setTimeMode(mode)}
                  className={`min-h-[36px] px-3 py-1 rounded-lg text-xs font-medium transition-colors whitespace-nowrap ${
                    timeMode === mode
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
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
                className="text-xs font-medium text-slate-600 dark:text-slate-300 whitespace-nowrap"
              >
                {timeMode === 'Leave at' ? 'Departure time:' : 'Target arrival time:'}
              </label>
              <input
                id="journey-time-input"
                type="time"
                value={selectedTime}
                onChange={(e) => setSelectedTime(e.target.value)}
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-mono-tabular text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          )}
        </div>

        {formError && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{formError}</p>
        )}

        <button
          type="submit"
          className="w-full min-h-[48px] px-6 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors"
        >
          <span>Find Routes</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </form>

      {/* Recent Searches */}
      <section aria-labelledby="recent-searches-heading">
        <h3
          id="recent-searches-heading"
          className="font-display text-base font-bold text-slate-900 dark:text-white mb-3"
        >
          Recent Searches
        </h3>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800 overflow-hidden">
          {recentSearches.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectRecent(item)}
              className="w-full text-left px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors flex items-center justify-between gap-4 min-h-[56px]"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Clock className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                    {item.from} → {item.to}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{item.label}</p>
                </div>
              </div>
              <span className="text-xs font-medium text-blue-600 dark:text-blue-400 whitespace-nowrap">
                Fill
              </span>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
