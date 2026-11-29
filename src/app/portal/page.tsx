import { CircleCheck, LogOut, Mail } from "lucide-react";
import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { DemoBanner } from "@/components/app/demo-banner";
import { Logo } from "@/components/app/logo";
import { ChargeBadge, PriorityMark, RequestBadge } from "@/components/ui/badge";
import { Empty, Panel } from "@/components/ui/page";
import { requireTenant } from "@/lib/auth";
import { getTenantHome } from "@/lib/data";
import { daysBetween, plural, fmtDate, fmtPeriod, inr } from "@/lib/utils";
import { PayDialog, RaiseRequestDialog } from "./tenant-forms";

export const metadata = { title: "My home" };

export default async function Portal() {
  const s = await requireTenant();
  const { lease, charges, requests, today } = await getTenantHome(s.userId);
  const unpaid = charges.filter((c) => c.status !== "paid").sort((a, b) => a.period.localeCompare(b.period));
  const owed = unpaid.reduce((n, c) => n + c.amount - c.paid, 0);
  const next = unpaid[0];

  return (
    <div className="min-h-dvh">
      {s.demo && <DemoBanner />}
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <Link href="/portal"><Logo /></Link>
          <form action={logout}>
            <button className="flex h-9 items-center gap-2 rounded-lg px-2.5 text-sm text-ink-2 hover:bg-sunken hover:text-ink"><LogOut className="size-4" aria-hidden />Sign out</button>
          </form>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8 sm:px-6">
        <h1 className="text-[28px] font-semibold tracking-[-0.02em] sm:text-[32px]">Hi {s.name.split(" ")[0]}</h1>

        {!lease ? (
          <Panel className="mt-6">
            <Empty title="No active lease" body="Your property manager has not started a lease for you yet. Once they do, your rent and home details show up here." />
          </Panel>
        ) : (
          <>
            <p className="mt-1 text-[15px] text-ink-2">{lease.property_name}, unit {lease.unit_label}</p>

            <section className="mt-6 rounded-2xl border border-line bg-surface p-5 sm:p-6" aria-label="Rent">
              {next ? (
                <div className="flex flex-wrap items-end justify-between gap-5">
                  <div>
                    <p className="text-sm text-ink-2">{unpaid.length > 1 ? `You owe for ${unpaid.length} months` : `Rent for ${fmtPeriod(next.period)}`}</p>
                    <p className="mt-1 text-[40px] leading-none font-semibold tracking-[-0.03em] num">{inr(owed)}</p>
                    <p className={`mt-2 text-sm num ${next.status === "overdue" ? "text-brick" : "text-ink-2"}`}>
                      {next.status === "overdue" ? `Overdue since ${fmtDate(next.due_date)}, ${plural(daysBetween(next.due_date, today), "day")} late` : `Due on ${fmtDate(next.due_date)}`}
                    </p>
                  </div>
                  <PayDialog charge={next} big />
                </div>
              ) : (
                <div>
                  <p className="text-sm text-ink-2">Rent</p>
                  <p className="mt-1 flex items-center gap-2 text-2xl font-semibold tracking-tight text-moss-ink"><CircleCheck className="paid-check size-6 shrink-0" aria-hidden />You are paid up</p>
                  <p className="mt-1 text-sm text-ink-2 num">Next rent of {inr(lease.monthly_rent)} is due on day {lease.due_day} of next month.</p>
                </div>
              )}
            </section>

            <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <Panel title="Repairs" flush action={<RaiseRequestDialog />}>
                {requests.length ? (
                  <ul className="divide-y divide-line">
                    {requests.map((r) => (
                      <li key={r.id} className="px-4 py-3 sm:px-5">
                        <div className="flex items-start justify-between gap-3">
                          <p className="font-medium">{r.title}</p>
                          <RequestBadge status={r.status} />
                        </div>
                        <p className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
                          Reported {fmtDate(r.created_at)}{r.assignee && r.status !== "resolved" ? `. ${r.assignee} is on it` : ""}
                          <PriorityMark priority={r.priority} />
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : <Empty title="Nothing reported" body="If something in your home breaks, report it here and your manager is told at once." />}
              </Panel>

              <Panel title="Your lease">
                <dl className="grid gap-3 text-sm">
                  {[
                    ["Home", `${lease.property_name}, unit ${lease.unit_label}`],
                    ["Address", `${lease.address}, ${lease.city}`],
                    ["Size", lease.bedrooms ? `${lease.bedrooms} BHK` : "Studio"],
                    ["Lease", `${fmtDate(lease.start_date)} to ${fmtDate(lease.end_date)}`],
                    ["Rent", `${inr(lease.monthly_rent)}, due on day ${lease.due_day}`],
                    ["Deposit held", inr(lease.deposit)],
                  ].map(([k, v]) => (
                    <div key={k} className="grid grid-cols-[96px_1fr] gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
                      <dt className="text-ink-3">{k}</dt><dd className="num">{v}</dd>
                    </div>
                  ))}
                </dl>
                <a href={`mailto:${lease.manager_email}`} className="mt-4 flex items-center gap-2 rounded-lg bg-canvas px-3 py-2.5 text-sm hover:bg-sunken">
                  <Mail className="size-4 text-ink-3" aria-hidden />
                  <span>Managed by <span className="font-medium">{lease.manager_name}</span></span>
                </a>
              </Panel>
            </div>

            <Panel title="Payment history" flush className="mt-6">
              <ul className="divide-y divide-line">
                {charges.map((c) => (
                  <li key={c.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="font-medium">{fmtPeriod(c.period)}</p>
                      <p className="text-[13px] text-ink-3 num">{c.status === "paid" && c.last_paid_on ? `Paid ${fmtDate(c.last_paid_on)}` : `Due ${fmtDate(c.due_date)}`}</p>
                    </div>
                    <span className="font-medium num">{inr(c.amount)}</span>
                    <ChargeBadge status={c.status} />
                  </li>
                ))}
              </ul>
            </Panel>
          </>
        )}
      </main>
    </div>
  );
}
