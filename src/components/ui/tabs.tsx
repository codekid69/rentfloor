import Link from "next/link";
import { cn } from "@/lib/utils";

/** Filter tabs that live in the URL, so a filtered view can be refreshed, shared and bookmarked. */
export function LinkTabs({ items, active, label }: { items: { href: string; label: string; count?: number; value: string }[]; active: string; label: string }) {
  return (
    <nav aria-label={label} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="inline-flex gap-1 rounded-lg bg-sunken p-1">
        {items.map((t) => (
          <li key={t.value}>
            <Link href={t.href} aria-current={t.value === active ? "page" : undefined}
              className={cn("press flex h-8 items-center gap-1.5 rounded-md px-3 text-sm whitespace-nowrap pointer-coarse:h-10",
                t.value === active ? "bg-surface font-medium text-ink shadow-sm" : "text-ink-2 hover:text-ink")}>
              {t.label}
              {t.count !== undefined && <span className="text-xs text-ink-3 num">{t.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
