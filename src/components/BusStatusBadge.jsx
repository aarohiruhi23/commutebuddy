import { AlertTriangle, CheckCircle2, Radio, WifiOff } from 'lucide-react';

const statusConfig = {
  Live: {
    icon: Radio,
    pulse: true,
    tone: 'cb-status-live',
    classes:
      'bg-gradient-to-r from-[#A855F7] to-[#C084FC] text-[#0B0912] border-[#C084FC] font-bold shadow-[0_0_16px_-6px_rgba(168,85,247,0.8)]',
  },
  'On time': {
    icon: CheckCircle2,
    pulse: true,
    tone: 'cb-status-on-time',
    classes:
      'bg-gradient-to-r from-[#A855F7] to-[#C084FC] text-[#0B0912] border-[#C084FC] font-bold shadow-[0_0_16px_-6px_rgba(168,85,247,0.8)]',
  },
  'Delayed signal': {
    icon: AlertTriangle,
    pulse: false,
    tone: 'cb-status-delayed',
    classes: 'bg-[#1A1527] text-[#C084FC] border-[#A855F7]/70 font-semibold',
  },
  Delayed: {
    icon: AlertTriangle,
    pulse: false,
    tone: 'cb-status-delayed',
    classes: 'bg-[#1A1527] text-[#C084FC] border-[#A855F7]/70 font-semibold',
  },
  'Tracking unavailable': {
    icon: WifiOff,
    pulse: false,
    tone: 'cb-status-unavailable',
    classes:
      'bg-[#120F1C] text-[#F5F0FF]/70 border-dashed border-[rgba(168,85,247,0.34)] font-medium',
  },
  'Not operating': {
    icon: WifiOff,
    pulse: false,
    tone: 'cb-status-not-operating',
    classes:
      'bg-[#120F1C] text-[#F5F0FF]/55 border-dashed border-[rgba(168,85,247,0.24)] font-medium',
  },
};

export default function BusStatusBadge({ status = 'Live', compact = false }) {
  const cfg = statusConfig[status] || statusConfig['On time'];
  const Icon = cfg.icon;

  return (
    <span
      data-status={status}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-full border text-xs ${
        compact ? 'px-2.5 py-0.5' : 'px-3 py-1'
      } ${cfg.tone} ${cfg.classes}`}
    >
      {cfg.pulse ? (
        <span className="relative flex h-2 w-2 shrink-0" aria-hidden="true">
          <span className="cb-beacon-dot absolute inline-flex h-full w-full rounded-full bg-[#0B0912]/45" />
          <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0B0912]" />
        </span>
      ) : (
        <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{status}</span>
    </span>
  );
}
