export default function Switch({
  checked = false,
  onChange,
  label,
  description,
  ariaLabel,
  disabled = false,
  className = '',
}) {
  return (
    <div className={`flex items-center justify-between gap-4 ${className}`}>
      {(label || description) && (
        <div className="min-w-0">
          {label && <p className="text-sm font-semibold text-[#F5F0FF]">{label}</p>}
          {description && <p className="text-xs text-[#F5F0FF]/65 mt-0.5">{description}</p>}
        </div>
      )}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel || label}
        disabled={disabled}
        onClick={() => !disabled && onChange?.(!checked)}
        className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full p-1 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
          checked
            ? 'bg-gradient-to-r from-[#A855F7] to-[#C084FC] shadow-[0_0_16px_-4px_rgba(168,85,247,0.75)]'
            : 'bg-[#231C33] border border-[rgba(168,85,247,0.28)]'
        }`}
      >
        <span
          className={`inline-block h-6 w-6 transform rounded-full transition-transform ${
            checked ? 'translate-x-6 bg-[#0B0912]' : 'translate-x-0 bg-[#F5F0FF]/80'
          }`}
        />
      </button>
    </div>
  );
}
