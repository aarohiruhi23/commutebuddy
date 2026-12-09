export default function Skeleton({ className = '', rows = 3 }) {
  return (
    <div
      className={`rounded-2xl bg-[#120F1C] border border-[rgba(168,85,247,0.18)] p-5 space-y-3 ${className}`}
      aria-hidden="true"
    >
      <div className="h-5 w-1/3 rounded-lg cb-shimmer" />
      {Array.from({ length: rows }).map((_, idx) => (
        <div
          key={idx}
          className={`h-3.5 rounded-lg cb-shimmer ${idx === rows - 1 ? 'w-3/5' : 'w-full'}`}
        />
      ))}
    </div>
  );
}
