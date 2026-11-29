/** Neutral list-page skeleton: a title, a toolbar and a few rows. The dashboard has its own. */
export default function Loading() {
  return (
    <div role="status" aria-busy="true" className="skeleton">
      <span className="sr-only">Loading</span>
      <div className="mb-2 h-8 w-44 rounded-md bg-sunken" />
      <div className="mb-6 h-4 w-72 max-w-full rounded bg-sunken" />
      <div className="mb-4 h-9 w-80 max-w-full rounded-lg bg-sunken" />
      <div className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} className="flex items-center gap-3 p-4">
            <div className="size-9 shrink-0 rounded-full bg-sunken" />
            <div className="flex-1"><div className="mb-2 h-4 w-40 rounded bg-sunken" /><div className="h-3 w-56 max-w-full rounded bg-sunken" /></div>
            <div className="h-8 w-24 rounded-md bg-sunken" />
          </div>
        ))}
      </div>
    </div>
  );
}
