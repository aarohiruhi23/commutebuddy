import { useEffect, useState } from 'react';
import { Bell, BellRing, Clock, MapPin, Pause, Play, RotateCcw } from 'lucide-react';
import BusStatusBadge from '../components/BusStatusBadge';
import MapView from '../components/MapView';
import { useApp } from '../context/AppContext';
import { bus56PathCoords, bus56Stops } from '../data/demoData';
import { useBusSimulation } from '../hooks/useBusSimulation';

export default function BusTrackingPage() {
  const { busAlertSet, triggerBusAlert, trackingTarget } = useApp();
  const [selectedStopId, setSelectedStopId] = useState(trackingTarget?.stopId || 'stop_1');

  useEffect(() => {
    if (trackingTarget?.stopId) {
      setSelectedStopId(trackingTarget.stopId);
    }
  }, [trackingTarget?.stopId]);

  const {
    busNumber,
    routeTitle,
    currentPosition,
    nearestStop,
    selectedStop,
    etaMinutes,
    distanceKm,
    status,
    isDelayed,
    setIsDelayed,
    isPaused,
    setIsPaused,
    resetSimulation,
    lastUpdated,
  } = useBusSimulation(selectedStopId);

  const displayedBus = trackingTarget?.busNumber || busNumber;

  return (
    <div className="space-y-5">
      {/* Header with explicit Demo data notice */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
            Demo data · Simulated GPS telemetry along Salkia – Esplanade corridor
          </p>
          <h2 className="mt-0.5 font-display text-2xl font-bold text-slate-900 dark:text-white">
            {displayedBus} Live Map
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
          >
            {isPaused ? (
              <>
                <Play className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Resume Demo</span>
              </>
            ) : (
              <>
                <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Pause Demo</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsDelayed((prev) => !prev)}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
          >
            Simulate: {isDelayed ? 'On time' : 'Delayed'}
          </button>

          <button
            type="button"
            onClick={resetSimulation}
            aria-label="Reset bus position to Salkia"
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Restart</span>
          </button>
        </div>
      </div>

      {/* Responsive Split: Map + Tracking Bottom/Side Sheet */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-7 xl:col-span-8 h-[360px] sm:h-[440px] lg:h-[540px]">
          <MapView
            stops={bus56Stops}
            routePath={bus56PathCoords}
            busPosition={currentPosition}
            selectedStopId={selectedStopId}
            onSelectStop={setSelectedStopId}
            busStatus={status}
          />
        </div>

        <section
          aria-label="Live bus status details"
          className="lg:col-span-5 xl:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5"
        >
          <div className="space-y-5">
            <div className="lg:hidden w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto" />

            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Demo data · {routeTitle}
                </p>
                <h3 className="mt-0.5 font-display text-xl font-bold text-slate-900 dark:text-white">
                  {displayedBus}
                </h3>
              </div>
              <BusStatusBadge status={status} />
            </div>

            {trackingTarget?.boardingStopName && (
              <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-xl px-3 py-2">
                Selected route boarding stop:{' '}
                <strong className="text-slate-900 dark:text-white">
                  {trackingTarget.boardingStopName}
                </strong>
              </p>
            )}

            <div>
              <label
                htmlFor="boarding-stop-select"
                className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1.5"
              >
                Selected Boarding Stop
              </label>
              <div className="relative">
                <MapPin
                  className="w-4 h-4 text-blue-600 dark:text-blue-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
                <select
                  id="boarding-stop-select"
                  value={selectedStopId}
                  onChange={(e) => setSelectedStopId(e.target.value)}
                  className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm font-medium text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                >
                  {bus56Stops.map((stop) => (
                    <option key={stop.id} value={stop.id}>
                      {stop.order}. {stop.name} ({stop.scheduledTime})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">Estimated Arrival</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {etaMinutes} min
                </p>
              </div>
              <div className="rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">Distance Away</p>
                <p className="mt-1 font-display text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {distanceKm} km
                </p>
              </div>
            </div>

            <div className="space-y-2 text-sm border-t border-slate-100 dark:border-slate-800 pt-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400">Currently near</span>
                <span className="font-medium text-slate-900 dark:text-white">
                  {nearestStop.name}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  Last updated
                </span>
                <span className="font-mono-tabular text-xs text-slate-700 dark:text-slate-300">
                  {lastUpdated} (Demo data)
                </span>
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              onClick={() => triggerBusAlert(selectedStop.name, displayedBus)}
              className={`w-full min-h-[48px] px-5 py-3 rounded-xl font-semibold text-sm inline-flex items-center justify-center gap-2 transition-colors ${
                busAlertSet
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-blue-600 hover:bg-blue-700 text-white'
              }`}
            >
              {busAlertSet ? (
                <>
                  <BellRing className="w-4 h-4" aria-hidden="true" />
                  <span>Alert Set for {selectedStop.name}</span>
                </>
              ) : (
                <>
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  <span>Set alert for this bus</span>
                </>
              )}
            </button>
            <p className="text-xs text-center text-slate-500 dark:text-slate-400">
              {busAlertSet
                ? 'Demo alert added to your Notifications tab.'
                : 'Click any stop marker on the map to change boarding stop.'}
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
