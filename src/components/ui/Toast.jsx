import { AlertTriangle, CheckCircle2, Info } from 'lucide-react';

export default function Toast({
  variant = 'info',
  title,
  children,
  action = null,
  className = '',
}) {
  const Icon = variant === 'success' ? CheckCircle2 : variant === 'warning' ? AlertTriangle : Info;

  const surfaceStyle =
    variant === 'warning'
      ? 'bg-[#231C33] border-2 border-[#C084FC]/70 shadow-[0_0_24px_-6px_rgba(168,85,247,0.55)]'
      : 'bg-[#1A1527] border border-[rgba(168,85,247,0.32)]';

  return (
    <div
      role="status"
      className={`rounded-2xl px-4 py-3 text-sm text-[#F5F0FF] flex items-start gap-3 ${surfaceStyle} ${className}`}
    >
      <Icon className="w-4 h-4 text-[#C084FC] shrink-0 mt-0.5" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        {title && <p className="font-semibold text-[#F5F0FF]">{title}</p>}
        <div className="text-[#F5F0FF]/85">{children}</div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
