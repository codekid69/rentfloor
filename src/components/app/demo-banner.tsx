"use client";
import { useTransition } from "react";
import { resetDemoData } from "@/app/actions/auth";

export function DemoBanner() {
  const [pending, start] = useTransition();
  return (
    <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 bg-brass-soft px-4 py-2 text-center text-[13px] text-[#6d4f12]">
      <span>You are using a demo account. Changes are shared with other visitors.</span>
      <button onClick={() => start(() => resetDemoData())} disabled={pending} className="font-medium underline underline-offset-2 disabled:opacity-60">
        {pending ? "Resetting…" : "Reset demo data"}
      </button>
    </div>
  );
}
