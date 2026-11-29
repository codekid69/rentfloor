export default function Loading() {
  return (
    <div role="status" aria-busy="true" className="skeleton">
      <span className="sr-only">Loading</span>
      <div className="mb-6 h-8 w-48 rounded-md bg-sunken" />
      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-24 rounded-xl bg-sunken" />)}
      </div>
      <div className="h-72 rounded-xl bg-sunken" />
    </div>
  );
}
