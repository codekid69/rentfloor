"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Filter tabs that live in the URL, so a filtered view can be refreshed, shared and bookmarked.
 * The clicked tab shows as selected straight away (before the server answers), and on phones the
 * active or focused tab is scrolled into view inside the strip.
 */
export function LinkTabs({ items, active, label }: { items: { href: string; label: string; count?: number; value: string }[]; active: string; label: string }) {
  const nav = useRef<HTMLElement>(null);
  const [clicked, setClicked] = useState<string | null>(null);
  const current = clicked ?? active;
  useEffect(() => setClicked(null), [active]);
  useEffect(() => {
    nav.current?.querySelector('[aria-current="page"]')?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [current]);
  return (
    <nav ref={nav} aria-label={label} className="-mx-4 scroll-px-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <ul className="inline-flex gap-1 rounded-lg bg-sunken p-1">
        {items.map((t) => (
          <li key={t.value}>
            <Link href={t.href} aria-current={t.value === current ? "page" : undefined}
              onClick={() => setClicked(t.value)}
              onFocus={(e) => e.currentTarget.scrollIntoView({ inline: "nearest", block: "nearest" })}
              className={cn("press flex h-8 items-center gap-1.5 rounded-md px-3 text-sm whitespace-nowrap pointer-coarse:h-10",
                t.value === current ? "bg-surface font-medium text-ink shadow-sm" : "text-ink-2 hover:text-ink")}>
              {t.label}
              {t.count !== undefined && <span className="text-xs text-ink-3 num">{t.count}</span>}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
