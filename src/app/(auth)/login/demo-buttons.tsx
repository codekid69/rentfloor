"use client";
import { Building2, KeyRound, LoaderCircle } from "lucide-react";
import { useState, useTransition } from "react";
import { demoLogin } from "@/app/actions/auth";

const ROLES = [
  ["manager", Building2, "Continue as property manager", "3 buildings, 22 units, rent and repairs"],
  ["tenant", KeyRound, "Continue as tenant", "Pay rent and report a repair"],
] as const;

/** One-click demo sign-in. While one is signing in, both buttons are disabled and the chosen one says so. */
export function DemoButtons() {
  const [pending, start] = useTransition();
  const [which, setWhich] = useState<string | null>(null);
  return (
    <div className="mt-6 grid gap-2.5">
      {ROLES.map(([role, Icon, title, body]) => {
        const busy = pending && which === role;
        return (
          <button key={role} type="button" disabled={pending} aria-busy={busy}
            onClick={() => { setWhich(role); start(() => demoLogin(role)); }}
            className="press group flex w-full items-center gap-3.5 rounded-xl border border-line-strong bg-surface p-3.5 text-left hover:border-ink disabled:opacity-60 aria-busy:opacity-100 aria-busy:border-ink">
            <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brass-soft text-brass">
              {busy ? <LoaderCircle className="pending-spin size-5" aria-hidden /> : <Icon className="size-5" aria-hidden />}
            </span>
            <span className="min-w-0">
              <span className="block font-medium">{title}</span>
              <span className="block text-[13px] text-ink-3">{busy ? "Signing in…" : body}</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
