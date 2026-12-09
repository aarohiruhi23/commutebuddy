export default function IconButton({
  children,
  label,
  variant = 'ghost',
  className = '',
  type = 'button',
  ...props
}) {
  const styles =
    variant === 'solid'
      ? 'bg-gradient-to-br from-[#A855F7] to-[#C084FC] text-[#0B0912] border border-[#C084FC]/60 hover:brightness-110'
      : variant === 'surface'
        ? 'bg-[#1A1527] text-[#F5F0FF] border border-[rgba(168,85,247,0.28)] hover:bg-[#231C33] hover:border-[#C084FC]/60'
        : 'bg-transparent text-[#F5F0FF]/80 border border-transparent hover:bg-[#1A1527] hover:text-[#F5F0FF]';

  return (
    <button
      type={type}
      aria-label={label}
      title={label}
      className={`inline-flex items-center justify-center min-w-[44px] min-h-[44px] rounded-xl transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${styles} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
