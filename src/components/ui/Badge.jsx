import { AlertTriangle, CheckCircle2, Clock, Radio, WifiOff } from 'lucide-react';

const BADGE_VARIANTS = {
  solid:
    'bg-gradient-to-r from-[#A855F7] to-[#C084FC] text-[#0B0912] border border-[#C084FC]/60 font-bold',
  outline: 'bg-[#1A1527] text-[#C084FC] border border-[#A855F7]/55 font-semibold',
  muted:
    'bg-[#120F1C] text-[#F5F0FF]/75 border border-dashed border-[rgba(168,85,247,0.3)] font-medium',
  critical:
    'bg-[#231C33] text-[#F5F0FF] border-2 border-[#C084FC] shadow-[0_0_16px_-4px_rgba(168,85,247,0.75)] font-bold',
};

export function Badge({ children, variant = 'outline', icon = null, className = '', ...props }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs leading-none tracking-tight ${
        BADGE_VARIANTS[variant] || BADGE_VARIANTS.outline
      } ${className}`}
      {...props}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}

const STATUS_MAP = {
  live: {
    label: 'Live GPS',
    variant: 'solid',
    Icon: Radio,
    pulse: true,
  },
  'on-time': {
    label: 'On time',
    variant: 'solid',
    Icon: CheckCircle2,
    pulse: true,
  },
  delayed: {
    label: 'Delayed signal',
    variant: 'outline',
    Icon: Clock,
    pulse: false,
  },
  unavailable: {
    label: 'Tracking unavailable',
    variant: 'muted',
    Icon: WifiOff,
    pulse: false,
  },
  critical: {
    label: 'Critical',
    variant: 'critical',
    Icon: AlertTriangle,
    pulse: false,
  },
};

export function StatusBadge({ status = 'unavailable', label, className = '' }) {
  const cfg = STATUS_MAP[status] || STATUS_MAP.unavailable;
  const Icon = cfg.Icon;
  return (
    <Badge
      variant={cfg.variant}
      className={className}
      icon={
        cfg.pulse ? (
          <span className="relative flex h-2 w-2" aria-hidden="true">
            <span className="cb-beacon-dot absolute inline-flex h-full w-full rounded-full bg-[#0B0912]/45" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#0B0912]" />
          </span>
        ) : (
          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        )
      }
    >
      {label || cfg.label}
    </Badge>
  );
}

export default Badge;
