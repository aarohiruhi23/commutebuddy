import { useEffect } from 'react';
import { X } from 'lucide-react';
import IconButton from './IconButton';

export default function BottomSheet({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = 'max-w-lg',
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#0B0912]/80 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} bg-[#120F1C] border border-[rgba(168,85,247,0.3)] rounded-t-3xl sm:rounded-3xl shadow-[0_24px_60px_rgba(5,3,10,0.95)] max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="sm:hidden flex justify-center pt-2.5 pb-1">
          <span className="h-1.5 w-12 rounded-full bg-[rgba(192,132,252,0.35)]" />
        </div>
        <div className="flex items-start justify-between gap-3 px-5 py-4 border-b border-[rgba(168,85,247,0.18)]">
          <div>
            {title && <h2 className="text-lg font-bold text-[#F5F0FF]">{title}</h2>}
            {subtitle && <p className="text-xs text-[#F5F0FF]/65 mt-0.5">{subtitle}</p>}
          </div>
          <IconButton label="Close panel" variant="surface" onClick={onClose}>
            <X className="w-4 h-4" aria-hidden="true" />
          </IconButton>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
