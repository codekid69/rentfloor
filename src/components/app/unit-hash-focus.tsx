"use client";
import { useEffect } from "react";

/**
 * Scrolls to and highlights the unit named in the URL hash (#unit-<id>). A client-side navigation
 * from the stacking plan lands before the list exists and never updates CSS :target, so the
 * browser's own anchor jump and :target highlight do not happen; this does both on mount, on
 * hashchange, and on same-page plan clicks.
 */
export function UnitHashFocus() {
  useEffect(() => {
    const go = () => {
      const id = decodeURIComponent(location.hash.slice(1));
      if (!id.startsWith("unit-")) return;
      const el = document.getElementById(id);
      if (!el) return;
      document.querySelectorAll("[data-active-unit]").forEach((n) => n.removeAttribute("data-active-unit"));
      el.setAttribute("data-active-unit", "");
      el.scrollIntoView({ block: "center", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    };
    const onClick = (e: MouseEvent) => {
      const a = (e.target as HTMLElement).closest?.("a[href*='#unit-']");
      if (a) setTimeout(go, 50);
    };
    go();
    window.addEventListener("hashchange", go);
    document.addEventListener("click", onClick);
    return () => { window.removeEventListener("hashchange", go); document.removeEventListener("click", onClick); };
  }, []);
  return null;
}
