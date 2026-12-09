import { memo } from 'react';
import { AlertTriangle, Bell, Bus, Check, Clock, Info, WifiOff } from 'lucide-react';

const typeIcons = {
  minutes_15: {
    icon: Clock,
    style: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
  },
  minutes_5: {
    icon: Bell,
    style: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
  },
  approaching: {
    icon: Bus,
    style: 'bg-blue-50 text-blue-600 dark:bg-blue-950/60 dark:text-blue-400',
  },
  delay: {
    icon: AlertTriangle,
    style: 'bg-orange-50 text-orange-600 dark:bg-orange-950/60 dark:text-orange-400',
  },
  tracking_unavailable: {
    icon: WifiOff,
    style: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
  unavailable: {
    icon: WifiOff,
    style: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
  reminder: {
    icon: Bell,
    style: 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400',
  },
  info: {
    icon: Info,
    style: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  },
};

function NotificationItem({ notification, onMarkRead }) {
  const config = typeIcons[notification.type] || typeIcons.info;
  const Icon = config.icon;
  const bodyText = notification.message || notification.body || '';

  return (
    <div
      className={`flex items-start gap-4 p-4 sm:p-5 transition-colors ${
        notification.read ? 'bg-white dark:bg-slate-900' : 'bg-blue-50/40 dark:bg-blue-950/20'
      }`}
    >
      <div
        className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${config.style}`}
      >
        <Icon className="w-5 h-5" aria-hidden="true" />
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3
            className={`text-sm sm:text-base font-semibold ${
              notification.read
                ? 'text-slate-800 dark:text-slate-200'
                : 'text-slate-900 dark:text-white'
            }`}
          >
            {notification.title}
          </h3>
          <span className="text-xs text-slate-500 dark:text-slate-400 font-mono-tabular whitespace-nowrap">
            {notification.timestamp}
          </span>
        </div>

        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
          {bodyText}
        </p>

        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>{notification.busNumber || 'Bus 56'}</span>
          {notification.stopName && (
            <>
              <span aria-hidden="true">·</span>
              <span>{notification.stopName}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{notification.read ? 'Read' : 'Unread'}</span>
          {!notification.read && onMarkRead && (
            <>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onMarkRead(notification.id)}
                className="inline-flex items-center gap-1 text-blue-600 dark:text-blue-400 hover:underline font-medium min-h-[32px]"
              >
                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                Mark as read
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default memo(NotificationItem);
