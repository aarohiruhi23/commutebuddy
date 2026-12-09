import { memo } from 'react';
import { AlertTriangle, Bell, Bus, Check, Clock, Info, WifiOff } from 'lucide-react';

const typeIcons = {
  minutes_15: {
    icon: Clock,
    style: 'bg-[#231C33] text-[#C084FC] border border-[rgba(168,85,247,0.3)]',
  },
  minutes_5: {
    icon: Bell,
    style: 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912]',
  },
  approaching: {
    icon: Bus,
    style: 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912]',
  },
  delay: {
    icon: AlertTriangle,
    style: 'bg-[#231C33] text-[#C084FC] border border-[#C084FC]/60',
  },
  tracking_unavailable: {
    icon: WifiOff,
    style: 'bg-[#1A1527] text-[#F5F0FF]/65 border border-dashed border-[rgba(168,85,247,0.28)]',
  },
  unavailable: {
    icon: WifiOff,
    style: 'bg-[#1A1527] text-[#F5F0FF]/65 border border-dashed border-[rgba(168,85,247,0.28)]',
  },
  reminder: {
    icon: Bell,
    style: 'bg-[#231C33] text-[#C084FC] border border-[rgba(168,85,247,0.3)]',
  },
  info: {
    icon: Info,
    style: 'bg-[#1A1527] text-[#F5F0FF]/75 border border-[rgba(168,85,247,0.2)]',
  },
};

function NotificationItem({ notification, onMarkRead }) {
  const config = typeIcons[notification.type] || typeIcons.info;
  const Icon = config.icon;
  const bodyText = notification.message || notification.body || '';

  return (
    <div
      className={`flex items-start gap-4 p-4 sm:p-5 transition-colors ${
        notification.read ? 'bg-[#120F1C]' : 'bg-[#1A1527] shadow-[inset_3px_0_0_0_#A855F7]'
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
              notification.read ? 'text-[#F5F0FF]/85' : 'text-[#F5F0FF]'
            }`}
          >
            {notification.title}
          </h3>
          <span className="text-xs text-[#F5F0FF]/55 font-mono-tabular whitespace-nowrap">
            {notification.timestamp}
          </span>
        </div>

        <p className="mt-1 text-sm text-[#F5F0FF]/72 leading-relaxed">{bodyText}</p>

        <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs text-[#F5F0FF]/58">
          <span className="font-medium text-[#C084FC]">{notification.busNumber || 'Bus 56'}</span>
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
                className="inline-flex items-center gap-1 text-[#C084FC] hover:underline font-semibold min-h-[36px] cursor-pointer"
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
