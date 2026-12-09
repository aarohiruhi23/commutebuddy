const VARIANT_CLASSES = {
  default:
    'bg-[#120F1C] border border-[rgba(168,85,247,0.18)] shadow-[0_14px_36px_-16px_rgba(5,3,10,0.85)]',
  elevated:
    'bg-[#1A1527] border border-[rgba(168,85,247,0.28)] shadow-[0_18px_40px_-14px_rgba(5,3,10,0.92)]',
  soft: 'bg-[#231C33] border border-[rgba(192,132,252,0.28)]',
  interactive:
    'bg-[#120F1C] border border-[rgba(168,85,247,0.18)] hover:bg-[#1A1527] hover:border-[rgba(192,132,252,0.48)] hover:shadow-[0_0_28px_-10px_rgba(168,85,247,0.4)] transition-all duration-200',
};

export default function Card({
  children,
  variant = 'default',
  padding = 'p-5 sm:p-6',
  className = '',
  as: Component = 'div',
  ...props
}) {
  return (
    <Component
      className={`rounded-2xl text-[#F5F0FF] ${
        VARIANT_CLASSES[variant] || VARIANT_CLASSES.default
      } ${padding} ${className}`}
      {...props}
    >
      {children}
    </Component>
  );
}
