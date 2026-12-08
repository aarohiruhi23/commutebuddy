export default function SkeletonCard({ rows = 2 }) {
  return (
    <div
      aria-hidden="true"
      className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 animate-pulse"
    >
      <div className="flex items-center justify-between gap-4 mb-4">
        <div className="h-5 w-40 bg-slate-200 dark:bg-slate-800 rounded-md" />
        <div className="h-6 w-20 bg-slate-200 dark:bg-slate-800 rounded-md" />
      </div>
      <div className="space-y-2.5">
        {Array.from({ length: rows }).map((_, index) => (
          <div
            key={index}
            className="h-3.5 bg-slate-100 dark:bg-slate-800/70 rounded-md"
            style={{ width: `${88 - index * 14}%` }}
          />
        ))}
      </div>
      <div className="mt-5 pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
        <div className="h-4 w-32 bg-slate-100 dark:bg-slate-800/70 rounded-md" />
        <div className="h-9 w-24 bg-slate-200 dark:bg-slate-800 rounded-lg" />
      </div>
    </div>
  );
}
