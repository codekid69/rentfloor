"use client";
import { useRef } from "react";

/** Apple's momentum projection: where a flick would come to rest (decelerationRate ~0.998). */
const project = (velocity: number, rate = 0.998) => ((velocity / 1000) * rate) / (1 - rate);
/** Soft boundary: the further past the edge, the less the sheet follows. */
const rubberband = (over: number, dim: number, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));

/**
 * Drag-to-dismiss for the phone bottom sheet. The sheet tracks the finger 1:1 from where it was
 * grabbed, resists upward pulls, and on release projects the flick: past half its height it
 * closes (the exit animation starts from the current offset, so there is no jump), otherwise it
 * settles back.
 */
export function useSheetDrag(panel: React.RefObject<HTMLElement | null>, onDismiss: () => void) {
  const s = useRef<{ id: number; y0: number; hist: { y: number; t: number }[] } | null>(null);

  const set = (dy: number, animate: boolean) => {
    const el = panel.current;
    if (!el) return;
    el.style.setProperty("--drag", `${dy}px`);
    el.style.transition = animate ? "transform 320ms cubic-bezier(0.2, 0.8, 0.2, 1)" : "none";
    el.style.transform = `translateY(${dy}px)`;
  };

  return {
    onPointerDown(e: React.PointerEvent<HTMLElement>) {
      if (window.matchMedia("(min-width: 640px)").matches) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      s.current = { id: e.pointerId, y0: e.clientY, hist: [{ y: e.clientY, t: e.timeStamp }] };
    },
    onPointerMove(e: React.PointerEvent<HTMLElement>) {
      const d = s.current;
      if (!d || d.id !== e.pointerId) return;
      d.hist.push({ y: e.clientY, t: e.timeStamp });
      if (d.hist.length > 6) d.hist.shift();
      const raw = e.clientY - d.y0;
      set(raw >= 0 ? raw : rubberband(raw, panel.current?.offsetHeight ?? 400), false);
    },
    onPointerUp(e: React.PointerEvent<HTMLElement>) {
      const d = s.current;
      s.current = null;
      if (!d || d.id !== e.pointerId) return;
      const dy = Math.max(0, e.clientY - d.y0);
      const a = d.hist[0]!, b = d.hist[d.hist.length - 1]!;
      const v = b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0; // px/s
      const h = panel.current?.offsetHeight ?? 400;
      if (dy + project(v) > h * 0.5 && v > -200) {
        const el = panel.current;
        if (el) { el.style.transition = "none"; el.style.transform = ""; el.style.setProperty("--drag", `${dy}px`); }
        onDismiss();
      } else {
        set(0, true);
      }
    },
    onPointerCancel() {
      s.current = null;
      set(0, true);
    },
  };
}
