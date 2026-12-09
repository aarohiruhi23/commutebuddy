import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  Bookmark,
  Bus,
  Clock,
  Compass,
  IndianRupee,
  MapPin,
  Route,
} from 'lucide-react';
import BusStatusBadge from '../components/BusStatusBadge';
import NotificationItem from '../components/NotificationItem';
import { useApp } from '../context/AppContext';
import { useLiveBusTracking } from '../hooks/useLiveBusTracking';
import { detectCommunityDisruptionSignal } from '../services/communityService';
import { getRoutes } from '../services/transitProvider';

export default function DashboardPage() {
  const {
    user,
    defaultRoute,
    notifications,
    unreadCount,
    markNotificationRead,
    updateJourney,
    disruptions,
    communityReports,
  } = useApp();
  const navigate = useNavigate();
  const liveTracking = useLiveBusTracking({
    busNumber: defaultRoute?.busNumber || 'Bus 56',
    selectedStopId: defaultRoute?.boardingStop || 'Salkia School Road',
  });
  const communitySignal = detectCommunityDisruptionSignal(communityReports);
  const topDisruption = disruptions[0] || null;

  const [bestRegularJourney, setBestRegularJourney] = useState(defaultRoute?.journeyData || null);
  const [loadingRegular, setLoadingRegular] = useState(false);

  // Run the routing engine for the default saved trip ("My Regular Trip")
  useEffect(() => {
    let active = true;

    async function computeDefaultTrip() {
      if (!defaultRoute) {
        setBestRegularJourney(null);
        return;
      }
      if (defaultRoute.journeyData) {
        setBestRegularJourney(defaultRoute.journeyData);
        return;
      }

      setLoadingRegular(true);
      try {
        const found = await getRoutes({
          from: defaultRoute.fromLocation || defaultRoute.from,
          to: defaultRoute.toLocation || defaultRoute.to,
          preferences: { sortBy: 'fastest', allowedModes: ['bus', 'train', 'metro'] },
        });
        if (active) {
          setBestRegularJourney(found[0] || null);
        }
      } finally {
        if (active) setLoadingRegular(false);
      }
    }

    computeDefaultTrip();
    return () => {
      active = false;
    };
  }, [defaultRoute]);

  const recentNotifications = notifications.slice(0, 3);

  const quickActions = [
    {
      to: '/plan',
      label: 'Find Route',
      description: 'Search & compare trips',
      icon: Compass,
    },
    {
      to: '/track',
      label: 'Track Bus',
      description: liveTracking.isDemoMode ? 'Sample Bus 56 map' : 'Real-time bus map',
      icon: Bus,
    },
    {
      to: '/saved',
      label: 'Saved Routes',
      description: 'Frequent trip presets',
      icon: Bookmark,
    },
    {
      to: '/notifications',
      label: 'Notifications',
      description: unreadCount > 0 ? `${unreadCount} unread alerts` : 'All caught up',
      icon: Bell,
    },
  ];

  const handleViewRegularDetails = () => {
    if (!bestRegularJourney) return;
    updateJourney({ selectedJourney: bestRegularJourney });
    navigate('/route-details', { state: { journeyData: bestRegularJourney } });
  };

  const transitLegs = bestRegularJourney?.legs?.filter((l) => l.mode !== 'walk') || [];
  const bestSummary = bestRegularJourney
    ? `${transitLegs.map((l) => l.routeName).join(' + ') || 'Direct Walk'} · ${
        bestRegularJourney.totalDurationMin
      } mins · ₹${bestRegularJourney.totalCost} · ${bestRegularJourney.changes} ${
        bestRegularJourney.changes === 1 ? 'change' : 'changes'
      }`
    : defaultRoute?.summary;

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {user.commuterLabel} · {user.homeArea}
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
            Good morning, {user.name.split(' ')[0]}
          </h2>
        </div>
        <Link
          to="/plan"
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap self-start sm:self-auto"
        >
          <Compass className="w-4 h-4" aria-hidden="true" />
          <span>Plan New Journey</span>
        </Link>
      </section>

      {(topDisruption || communitySignal) && (
        <section
          aria-label="Service alert"
          className="rounded-2xl border border-orange-200 dark:border-orange-800 bg-orange-50/70 dark:bg-orange-950/30 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3"
        >
          <div className="flex items-start gap-3 min-w-0">
            <AlertTriangle
              className="w-5 h-5 text-orange-600 dark:text-orange-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-orange-800 dark:text-orange-300">
                {topDisruption
                  ? topDisruption.source === 'official'
                    ? 'Official service notice'
                    : 'Community disruption alert'
                  : 'Community report'}
              </p>
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                {topDisruption ? topDisruption.title : communitySignal.label}
              </p>
            </div>
          </div>
          <Link
            to="/track"
            className="min-h-[38px] px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-orange-200 dark:border-orange-800 text-xs font-semibold text-orange-800 dark:text-orange-200 hover:bg-orange-100/60 dark:hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            View Live &amp; Backups
          </Link>
        </section>
      )}

      {/* My Regular Trip Card powered by Routing Engine */}
      <section
        aria-labelledby="regular-trip-heading"
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-blue-600 dark:text-blue-400">
              My Regular Trip · Smart Route Finder
            </p>
            <h3
              id="regular-trip-heading"
              className="mt-1 font-display text-xl font-bold text-slate-900 dark:text-white"
            >
              {defaultRoute ? defaultRoute.name : 'No Default Trip Selected'}
            </h3>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              {loadingRegular
                ? 'Finding best route for your regular trip...'
                : defaultRoute
                  ? `${defaultRoute.from} → ${defaultRoute.to} · ${bestSummary}`
                  : 'Save a route and set it as your default trip for quick morning access.'}
            </p>
          </div>
          <BusStatusBadge status={liveTracking.liveStatus} />
        </div>

        <div className="mt-5 pt-5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Next Bus ETA{' '}
                {liveTracking.isDemoMode
                  ? '· Sample Demo'
                  : liveTracking.hasLiveTelemetry
                    ? '· Live GPS'
                    : '· Offline'}
              </p>
              <p className="font-display text-lg font-bold text-slate-900 dark:text-white tabular-nums">
                {!liveTracking.isDemoMode && !liveTracking.hasLiveTelemetry
                  ? 'No GPS yet'
                  : liveTracking.eta.passedStop
                    ? 'Passed stop'
                    : liveTracking.eta.minutesAway === 0
                      ? 'Arriving'
                      : liveTracking.eta.minutesAway != null
                        ? `${liveTracking.eta.minutesAway} mins`
                        : '—'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <IndianRupee className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <p className="text-xs text-slate-500 dark:text-slate-400">Best Option</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white tabular-nums">
                {bestRegularJourney
                  ? `${bestRegularJourney.totalDurationMin} mins · ₹${bestRegularJourney.totalCost}`
                  : 'Bus 56 Direct'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 dark:text-slate-400">Boarding Stop</p>
              <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                {transitLegs[0]?.from?.name || defaultRoute?.boardingStop || 'Salkia School Road'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap lg:justify-end gap-2">
            {bestRegularJourney && (
              <button
                type="button"
                onClick={handleViewRegularDetails}
                className="flex-1 sm:flex-initial min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
              >
                <Route className="w-4 h-4" aria-hidden="true" />
                <span>Details</span>
              </button>
            )}
            <Link
              to="/track"
              className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs sm:text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <span>Track Bus</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Quick Actions */}
      <section aria-labelledby="quick-actions-heading">
        <h3
          id="quick-actions-heading"
          className="font-display text-base font-bold text-slate-900 dark:text-white mb-3"
        >
          Quick Actions
        </h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {quickActions.map((action) => {
            const Icon = action.icon;
            return (
              <Link
                key={action.to}
                to={action.to}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-blue-500 dark:hover:border-blue-500 rounded-2xl p-4 sm:p-5 transition-colors flex flex-col justify-between min-h-[112px]"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="mt-3">
                  <p className="font-display font-semibold text-sm sm:text-base text-slate-900 dark:text-white">
                    {action.label}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    {action.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Upcoming Alerts & Recent Notifications */}
      <section aria-labelledby="recent-alerts-heading">
        <div className="flex items-center justify-between gap-4 mb-3">
          <h3
            id="recent-alerts-heading"
            className="font-display text-base font-bold text-slate-900 dark:text-white"
          >
            Upcoming Alerts &amp; Recent Updates
          </h3>
          <Link
            to="/notifications"
            className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline whitespace-nowrap"
          >
            View all
          </Link>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
          {recentNotifications.length > 0 ? (
            recentNotifications.map((notification) => (
              <NotificationItem
                key={notification.id}
                notification={notification}
                onMarkRead={markNotificationRead}
              />
            ))
          ) : (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
                No recent alerts or notifications.
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Arrival reminders for your bus will appear here.
              </p>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
