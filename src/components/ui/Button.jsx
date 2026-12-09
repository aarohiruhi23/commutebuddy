import { Loader2 } from 'lucide-react';

const VARIANT_CLASSES = {
  primary:
    'bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] font-bold shadow-[0_8px_24px_-6px_rgba(168,85,247,0.55)] hover:brightness-110 active:scale-[0.99] border border-[#C084FC]/60',
  secondary:
    'bg-[#1A1527] text-[#F5F0FF] font-semibold border border-[rgba(168,85,247,0.34)] hover:bg-[#231C33] hover:border-[#C084FC]/70 active:scale-[0.99]',
  outline:
    'bg-transparent text-[#C084FC] font-semibold border border-[rgba(168,85,247,0.45)] hover:bg-[#A855F7]/15 hover:text-[#F5F0FF]',
  ghost:
    'bg-transparent text-[#F5F0FF]/80 font-medium border border-transparent hover:bg-[#1A1527] hover:text-[#F5F0FF]',
  danger:
    'bg-[#231C33] text-[#F5F0FF] font-semibold border-2 border-[#C084FC] shadow-[0_0_20px_-6px_rgba(168,85,247,0.65)] hover:bg-[#A855F7]/25',
};

const SIZE_CLASSES = {
  sm: 'min-h-[38px] px-3.5 py-2 text-xs rounded-xl gap-1.5',
  md: 'min-h-[44px] px-5 py-2.5 text-sm rounded-xl gap-2',
  lg: 'min-h-[50px] px-6 py-3 text-base rounded-2xl gap-2.5',
};

export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  leftIcon = null,
  rightIcon = null,
  fullWidth = false,
  className = '',
  ...props
}) {
  const isDisabled = disabled || loading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={`inline-flex items-center justify-center transition-all duration-150 cursor-pointer select-none disabled:opacity-50 disabled:cursor-not-allowed ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.primary
      } ${SIZE_CLASSES[size] || SIZE_CLASSES.md} ${fullWidth ? 'w-full' : ''} ${className}`}
      {...props}
    >
      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon
      )}
      {children}
      {!loading && rightIcon}
    </button>
  );
}
