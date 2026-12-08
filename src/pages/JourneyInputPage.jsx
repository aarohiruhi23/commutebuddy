import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, ArrowUpDown, Clock, LocateFixed, MapPin, Navigation2 } from 'lucide-react';
import { useApp } from '../context/AppContext';

const timeModes = ['Depart now', 'Leave at', 'Arrive by'];

export default function JourneyInputPage() {
  const { journey, updateJourney, recentSearches, addRecentSearch } = useApp();
  const navigate = useNavigate();

  const [home, setHome] = useState(journey.home || 'Salkia');
  const [destination, setDestination] = useState(journey.destination || 'Esplanade');
  const [timeMode, setTimeMode] = useState(journey.timeMode || 'Depart now');
  const [selectedTime, setSelectedTime] = useState(journey.selectedTime || '08:30');
  const [locationNotice, setLocationNotice] = useState('');
  const [error, setError] = useState('');

  const handleSwap = () => {
    setHome(destination);
    setDestination(home);
    setLocationNotice('');
    setError('');
  };

  const handleUseCurrentLocation = () => {
    // PHASE 2 INTEGRATION (Browser Geolocation API): Call navigator.geolocation.getCurrentPosition and reverse-geocode.
    setHome('Salkia School Road (Current Location)');
    setLocationNotice('Using demo current location near Salkia, Howrah.');
    setError('');
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    if (!home.trim() || !destination.trim()) {
      setError('Please enter both a starting location and a destination.');
      return;
    }
    updateJourney({
      home: home.trim(),
      destination: destination.trim(),
      timeMode,
      selectedTime,
    });
    addRecentSearch(home.trim(), destination.trim());
    navigate('/routes');
  };

  const handleSelectRecent = (item) => {
    setHome(item.from);
    setDestination(item.to);
    setError('');
    setLocationNotice('');
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Where are you heading?
        </h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
          Enter any starting point and destination to compare buses, trains, and metro routes.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-7 space-y-5"
      >
        <div className="space-y-4">
          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label
                htmlFor="from-location"
                className="text-sm font-medium text-slate-700 dark:text-slate-200"
              >
                From
              </label>
              <button
                type="button"
                onClick={handleUseCurrentLocation}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline min-h-[32px]"
              >
                <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Use my current location</span>
              </button>
            </div>
            <div className="relative">
              <MapPin
                className="w-4 h-4 text-blue-600 dark:text-blue-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="from-location"
                type="text"
                value={home}
                onChange={(e) => {
                  setHome(e.target.value);
                  setLocationNotice('');
                }}
                placeholder="Enter starting area, stop, or landmark"
                className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
            {locationNotice && (
              <p className="mt-1.5 text-xs text-emerald-600 dark:text-emerald-400">
                {locationNotice}
              </p>
            )}
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={handleSwap}
              aria-label="Swap From and To locations"
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
            >
              <ArrowUpDown className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Swap locations</span>
            </button>
          </div>

          <div>
            <label
              htmlFor="to-location"
              className="block text-sm font-medium text-slate-700 dark:text-slate-200 mb-1.5"
            >
              To
            </label>
            <div className="relative">
              <Navigation2
                className="w-4 h-4 text-emerald-600 dark:text-emerald-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="to-location"
                type="text"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                placeholder="Enter destination area, office, market, or station"
                className="w-full min-h-[46px] pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
            </div>
          </div>
        </div>

        {/* Optional Depart now / Leave at / Arrive by time selector */}
        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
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
                {timeMode === 'Leave at' ? 'Select departure time:' : 'Select target arrival time:'}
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

        {error && (
          <p className="text-xs font-medium text-red-600 dark:text-red-400">{error}</p>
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
