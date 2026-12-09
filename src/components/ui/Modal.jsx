import { useEffect } from 'react';
import { X } from 'lucide-react';
import IconButton from './IconButton';

export default function Modal({
  isOpen,
  onClose,
  title,
  subtitle,
  children,
  footer = null,
  maxWidth = 'max-w-2xl',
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B0912]/80 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className={`w-full ${maxWidth} bg-[#120F1C] border border-[rgba(168,85,247,0.3)] rounded-3xl shadow-[0_24px_64px_rgba(5,3,10,0.95)] max-h-[90vh] flex flex-col overflow-hidden`}
      >
        <div className="flex items-start justify-between gap-4 px-5 py-4 border-b border-[rgba(168,85,247,0.18)]">
          <div>
            {title && <h2 className="text-lg font-bold text-[#F5F0FF]">{title}</h2>}
            {subtitle && <p className="text-xs text-[#F5F0FF]/65 mt-0.5">{subtitle}</p>}
          </div>
          <IconButton label="Close modal" variant="surface" onClick={onClose}>
            <X className="w-4 h-4" aria-hidden="true" />
          </IconButton>
        </div>
        <div className="p-5 overflow-y-auto">{children}</div>
        {footer && (
          <div className="px-5 py-4 border-t border-[rgba(168,85,247,0.18)] bg-[#1A1527]/70">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
