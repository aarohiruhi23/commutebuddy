export default function SkeletonCard({ rows = 2 }) {
  return (
    <div
      aria-hidden="true"
      className="bg-[#120F1C] border border-[rgba(168,85,247,0.18)] rounded-2xl p-5"
    >
      <div className="flex items-center justify-between gap-4 mb-4">
        <div className="h-5 w-40 cb-shimmer rounded-md" />
        <div className="h-6 w-20 cb-shimmer rounded-md" />
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="h-3.5 cb-shimmer rounded-md"
            style={{ width: `${88 - index * 14}%` }}
          />
        ))}
      </div>
      <div className="mt-5 pt-4 border-t border-[rgba(168,85,247,0.14)] flex items-center justify-between">
        <div className="h-4 w-32 cb-shimmer rounded-md" />
        <div className="h-9 w-24 cb-shimmer rounded-lg" />
      </div>
    </div>
  );
}
