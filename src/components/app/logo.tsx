export function Logo({ className = "" }: { className?: string }) {
  // A key tag: the thing every rental hands over on day one.
  return (
    <span className={`inline-flex items-center gap-2 font-semibold tracking-tight ${className}`}>
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
        <path d="M5 4h9l5 5v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Z" fill="var(--brass)" />
        <circle cx="14" cy="9" r="1.8" fill="var(--canvas)" />
        <path d="M8 14h7M8 17h4" stroke="var(--canvas)" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
      <span>Rentfloor</span>
    </span>
  );
}
