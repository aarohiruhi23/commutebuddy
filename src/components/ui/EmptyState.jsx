export default function EmptyState({
  icon = null,
  title,
  description,
  action = null,
  className = '',
}) {
  return (
    <div
      className={`rounded-2xl bg-[#120F1C] border border-[rgba(168,85,247,0.2)] p-8 sm:p-10 text-center flex flex-col items-center justify-center ${className}`}
    >
      {icon && (
        <div className="w-12 h-12 rounded-2xl bg-[#231C33] border border-[rgba(192,132,252,0.3)] flex items-center justify-center text-[#C084FC] mb-4 shadow-[0_0_24px_-6px_rgba(168,85,247,0.45)]">
          {icon}
        </div>
      )}
      {title && <h3 className="text-base sm:text-lg font-bold text-[#F5F0FF]">{title}</h3>}
      {description && <p className="text-sm text-[#F5F0FF]/70 max-w-md mt-1.5">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
