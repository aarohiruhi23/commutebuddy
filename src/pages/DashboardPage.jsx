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
import { Card, EmptyState, GlassPanel } from '../components/ui';
import { useApp } from '../context/AppContext';
import { useLiveBusTracking } from '../hooks/useLiveBusTracking';
import { detectCommunityDisruptionSignal } from '../services/communityService';
import { getRoutes } from '../services/transitProvider';

export default function DashboardPage() {
  const {
    user,
    defaultRoute,
    savedRoutes,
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

  const etaHeadline =
    !liveTracking.isDemoMode && !liveTracking.hasLiveTelemetry
      ? 'No GPS yet'
      : liveTracking.eta.passedStop
        ? 'Passed stop'
        : liveTracking.eta.minutesAway === 0
          ? 'Arriving'
          : liveTracking.eta.minutesAway != null
            ? `${liveTracking.eta.minutesAway} mins`
            : '—';

  return (
    <div className="space-y-6">
      {/* Greeting Header */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#C084FC]">
            {user.commuterLabel} · {user.homeArea}
          </p>
          <h2 className="mt-1 font-display text-2xl sm:text-3xl font-extrabold text-[#F5F0FF]">
            Good morning, {user.name.split(' ')[0]}
          </h2>
        </div>
        <Link
          to="/plan"
          className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-sm font-bold inline-flex items-center justify-center gap-2 hover:brightness-110 transition-all shadow-[0_8px_24px_-6px_rgba(168,85,247,0.55)] whitespace-nowrap self-start sm:self-auto"
        >
          <Compass className="w-4 h-4" aria-hidden="true" />
          <span>Plan New Journey</span>
        </Link>
      </section>

      {(topDisruption || communitySignal) && (
        <section
          aria-label="Service alert"
          className="rounded-2xl border-2 border-[#C084FC]/60 bg-[#231C33] p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3 shadow-[0_0_28px_-8px_rgba(168,85,247,0.65)]"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#120F1C] border border-[rgba(192,132,252,0.4)] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#C084FC]">
                {topDisruption
                  ? topDisruption.source === 'official'
                    ? 'Official service notice'
                    : 'Community disruption alert'
                  : 'Community report'}
              </p>
              <p className="text-sm font-bold text-[#F5F0FF] mt-0.5">
                {topDisruption ? topDisruption.title : communitySignal.label}
              </p>
            </div>
          </div>
          <Link
            to="/track"
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#120F1C] border border-[rgba(192,132,252,0.45)] text-xs font-semibold text-[#F5F0FF] hover:bg-[#1A1527] transition-colors whitespace-nowrap inline-flex items-center"
          >
            View Live &amp; Backups
          </Link>
        </section>
      )}

      {/* Next-Bus Countdown Hero Card / Empty State */}
      {savedRoutes.length === 0 && !defaultRoute ? (
        <EmptyState
          icon={<Compass className="w-6 h-6" aria-hidden="true" />}
          title="Plan your first trip"
          description="Search multi-modal bus, train, and metro options and save your regular route for instant countdowns."
          action={
            <Link
              to="/plan"
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] text-sm font-bold inline-flex items-center gap-2"
            >
              <span>Plan your first trip</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          }
        />
      ) : (
        <GlassPanel
          as="section"
          strong
          aria-labelledby="regular-trip-heading"
          className="relative overflow-hidden"
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-[#A855F7]/18 blur-3xl"
          />

          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-wider text-[#C084FC]">
                My Regular Trip · Smart Route Finder
              </p>
              <h3
                id="regular-trip-heading"
                className="mt-1 font-display text-xl sm:text-2xl font-bold text-[#F5F0FF]"
              >
                {defaultRoute ? defaultRoute.name : 'No Default Trip Selected'}
              </h3>
              <p className="mt-1 text-sm text-[#F5F0FF]/72">
                {loadingRegular
                  ? 'Finding best route for your regular trip...'
                  : defaultRoute
                    ? `${defaultRoute.from} → ${defaultRoute.to} · ${bestSummary}`
                    : 'Save a route and set it as your default trip for quick morning access.'}
              </p>
            </div>
            <BusStatusBadge status={liveTracking.liveStatus} />
          </div>

          <div className="relative mt-5 pt-5 border-t border-[rgba(168,85,247,0.18)] grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-center">
            <div className="flex items-center gap-3 rounded-xl bg-[#120F1C]/80 border border-[rgba(168,85,247,0.18)] p-3">
              <div className="w-10 h-10 rounded-xl bg-[#231C33] text-[#C084FC] flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs text-[#F5F0FF]/60">
                  Next Bus ETA{' '}
                  {liveTracking.isDemoMode
                    ? '· Sample Demo'
                    : liveTracking.hasLiveTelemetry
                      ? '· Live GPS'
                      : '· Offline'}
                </p>
                <p className="font-mono-tabular text-lg font-bold text-[#F5F0FF]">{etaHeadline}</p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl bg-[#120F1C]/80 border border-[rgba(168,85,247,0.18)] p-3">
              <div className="w-10 h-10 rounded-xl bg-[#231C33] text-[#C084FC] flex items-center justify-center shrink-0">
                <IndianRupee className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <p className="text-xs text-[#F5F0FF]/60">Best Option</p>
                <p className="text-sm font-semibold text-[#F5F0FF] tabular-nums">
                  {bestRegularJourney
                    ? `${bestRegularJourney.totalDurationMin} mins · ₹${bestRegularJourney.totalCost}`
                    : 'Bus 56 Direct'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-xl bg-[#120F1C]/80 border border-[rgba(168,85,247,0.18)] p-3">
              <div className="w-10 h-10 rounded-xl bg-[#231C33] text-[#C084FC] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <p className="text-xs text-[#F5F0FF]/60">Boarding Stop</p>
                <p className="text-sm font-semibold text-[#F5F0FF] truncate">
                  {transitLegs[0]?.from?.name || defaultRoute?.boardingStop || 'Salkia School Road'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap lg:justify-end gap-2">
              {bestRegularJourney && (
                <button
                  type="button"
                  onClick={handleViewRegularDetails}
                  className="flex-1 sm:flex-initial min-h-[44px] px-3.5 py-2 rounded-xl border border-[rgba(168,85,247,0.34)] bg-[#120F1C] hover:bg-[#231C33] text-xs sm:text-sm font-semibold text-[#F5F0FF] inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Route className="w-4 h-4 text-[#C084FC]" aria-hidden="true" />
                  <span>Details</span>
                </button>
              )}
              <Link
                to="/track"
                className="flex-1 sm:flex-initial min-h-[44px] px-4 py-2 rounded-xl bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] hover:brightness-110 text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-1.5 transition-all whitespace-nowrap"
              >
                <span>Track Bus</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </GlassPanel>
      )}

      {/* Quick Actions */}
      <section aria-labelledby="quick-actions-heading">
        <h3
          id="quick-actions-heading"
          className="font-display text-base font-bold text-[#F5F0FF] mb-3"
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
                className="group bg-[#120F1C] border border-[rgba(168,85,247,0.18)] hover:bg-[#1A1527] hover:border-[#C084FC]/60 rounded-2xl p-4 sm:p-5 transition-all flex flex-col justify-between min-h-[118px] hover:shadow-[0_0_24px_-8px_rgba(168,85,247,0.45)]"
              >
                <div className="w-10 h-10 rounded-xl bg-[#231C33] border border-[rgba(168,85,247,0.28)] text-[#C084FC] flex items-center justify-center group-hover:scale-105 transition-transform">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="mt-3">
                  <p className="font-display font-bold text-sm sm:text-base text-[#F5F0FF]">
                    {action.label}
                  </p>
                  <p className="text-xs text-[#F5F0FF]/65 mt-0.5">{action.description}</p>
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
            className="font-display text-base font-bold text-[#F5F0FF]"
          >
            Upcoming Alerts &amp; Recent Updates
          </h3>
          <Link
            to="/notifications"
            className="text-sm font-semibold text-[#C084FC] hover:underline whitespace-nowrap"
          >
            View all
          </Link>
        </div>

        <Card padding="p-0" className="overflow-hidden divide-y divide-[rgba(168,85,247,0.14)]">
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
              <p className="text-sm font-semibold text-[#F5F0FF]">
                No recent alerts or notifications.
              </p>
              <p className="mt-1 text-xs text-[#F5F0FF]/60">
                Arrival reminders for your bus will appear here.
              </p>
            </div>
          )}
        </Card>
      </section>
    </div>
  );
}
