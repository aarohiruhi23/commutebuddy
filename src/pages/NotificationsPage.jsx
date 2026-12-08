import { BellOff, CheckCheck, Trash2 } from 'lucide-react';
import NotificationItem from '../components/NotificationItem';
import { useApp } from '../context/AppContext';

const alertSettingItems = [
  {
    key: 'before15',
    label: '15 minutes before arrival',
    description: 'Early reminder so you can wrap up and head out to the stop.',
  },
  {
    key: 'before5',
    label: '5 minutes before arrival',
    description: 'Final heads-up right before your bus reaches your boarding point.',
  },
  {
    key: 'busApproaching',
    label: 'Bus approaching alert',
    description: 'Triggered when your tracked bus enters a 500 m radius of your stop.',
  },
  {
    key: 'delayAlerts',
    label: 'Delay alerts',
    description: 'Get notified if traffic or route diversions add more than 5 minutes.',
  },
  {
    key: 'trackingUnavailable',
    label: 'Tracking unavailable alerts',
    description: 'Let me know when live GPS signal drops and fallback timetable is shown.',
  },
];

export default function NotificationsPage() {
  const {
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
    clearAllNotifications,
    notificationPrefs,
    toggleNotificationPref,
  } = useApp();

  return (
    <div className="space-y-8 max-w-4xl mx-auto">
      {/* Notifications Feed */}
      <section aria-labelledby="notifications-feed-heading" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              id="notifications-feed-heading"
              className="font-display text-2xl font-bold text-slate-900 dark:text-white"
            >
              Notifications
            </h2>
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
              {unreadCount > 0
                ? `${unreadCount} unread bus alerts`
                : 'You are all caught up on commute alerts'}
            </p>
          </div>

          {notifications.length > 0 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={markAllNotificationsRead}
                disabled={unreadCount === 0}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-colors"
              >
                <CheckCheck className="w-4 h-4" aria-hidden="true" />
                <span>Mark all read</span>
              </button>
              <button
                type="button"
                onClick={clearAllNotifications}
                className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-red-50 dark:hover:bg-red-950/40 text-xs sm:text-sm font-medium text-red-600 dark:text-red-400 inline-flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                <span>Clear all</span>
              </button>
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl overflow-hidden divide-y divide-slate-100 dark:divide-slate-800">
          {notifications.length > 0 ? (
            notifications.map((item) => (
              <NotificationItem
                key={item.id}
                notification={item}
                onMarkRead={markNotificationRead}
              />
            ))
          ) : (
            <div className="p-10 text-center">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 flex items-center justify-center mx-auto">
                <BellOff className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="mt-3 font-display text-base font-bold text-slate-900 dark:text-white">
                No notifications right now
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                When Bus 56 approaches your stop or experiences a delay, alerts will appear here.
              </p>
            </div>
          )}
        </div>
      </section>

      {/* Alert Settings Section */}
      <section aria-labelledby="alert-settings-heading" className="space-y-4">
        <div>
          <h3
            id="alert-settings-heading"
            className="font-display text-lg font-bold text-slate-900 dark:text-white"
          >
            Alert Settings
          </h3>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Choose which bus arrival and service alerts you want to receive (UI preview for Phase 1).
          </p>
        </div>

        {/* PHASE 2 INTEGRATION (Push Notifications): Sync toggle states with Web Push / FCM subscriptions. */}
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl divide-y divide-slate-100 dark:divide-slate-800">
          {alertSettingItems.map((setting) => {
            const enabled = notificationPrefs[setting.key];
            return (
              <div
                key={setting.key}
                className="flex items-center justify-between gap-4 p-4 sm:p-5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 dark:text-white">
                    {setting.label}
                  </p>
                  <p className="mt-0.5 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {setting.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={setting.label}
                  onClick={() => toggleNotificationPref(setting.key)}
                  className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
                    enabled ? 'bg-blue-600' : 'bg-slate-300 dark:bg-slate-700'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`pointer-events-none inline-block h-6 w-6 transform rounded-full bg-white shadow-sm transition-transform ${
                      enabled ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
