/** Remounts on route change (not on filter or search changes), so each page settles in once. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-in">{children}</div>;
}
