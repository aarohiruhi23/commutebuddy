export default function GlassPanel({
  children,
  strong = false,
  padding = 'p-5 sm:p-6',
  className = '',
  as: Component = 'div',
  ...props
}) {
  return (
    <Component
      className={`rounded-2xl backdrop-blur-xl border text-[#F5F0FF] ${
        strong
          ? 'bg-[#1A1527]/92 border-[rgba(192,132,252,0.34)] shadow-[0_20px_50px_-16px_rgba(5,3,10,0.95)]'
          : 'bg-[#120F1C]/80 border-[rgba(168,85,247,0.2)] shadow-[0_16px_42px_-16px_rgba(5,3,10,0.88)]'
      } ${padding} ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
