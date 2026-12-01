export function Skeleton({ className = "" }) {
  return (
    <div
      className={`animate-pulse rounded-xl bg-slate-200/75 dark:bg-slate-800/80 ${className}`}
    />
  );
}

export function PanelSkeleton({ rows = 4 }) {
  return (
    <div className="sf-card p-5">
      <Skeleton className="mb-5 h-5 w-40" />
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, index) => (
          <Skeleton key={index} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}
