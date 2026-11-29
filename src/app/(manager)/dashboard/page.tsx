import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { PaymentDialog } from "@/components/app/forms";
import { PlanLegend, StackingPlan } from "@/components/app/stacking-plan";
import { PriorityMark, RequestBadge } from "@/components/ui/badge";
import { Button, buttonClass } from "@/components/ui/button";
import { Empty, Panel } from "@/components/ui/page";
import { requireManager } from "@/lib/auth";
import { getDashboard, listProperties } from "@/lib/data";
import { cn, daysBetween, plural, fmtDate, fmtPeriod, inr } from "@/lib/utils";

export const metadata = { title: "Overview" };

function greeting() {
  const h = Number(new Intl.DateTimeFormat("en-IN", { hour: "numeric", hourCycle: "h23", timeZone: "Asia/Kolkata" }).format(new Date()));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

export default async function Dashboard() {
  const s = await requireManager();
  const [{ kpi, series, overdue, expiring, requests, today, period }, props] = await Promise.all([
    getDashboard(s.userId), listProperties(s.userId),
  ]);

  if (!props.length) {
    return (
      <>
        <h1 className="mb-6 text-[30px] font-semibold tracking-[-0.02em]">Welcome, {s.name.split(" ")[0]}</h1>
        <Panel>
          <Empty title="Add your first property" body="Start with a building, add its units, then add tenants and leases. Rent charges are created for you every month."
            action={<Link href="/properties" className={buttonClass()}>Go to properties</Link>} />
        </Panel>
      </>
    );
  }

  const pct = kpi.expected ? Math.round((kpi.collected / kpi.expected) * 100) : 0;
  const occ = kpi.units ? Math.round((kpi.occupied / kpi.units) * 100) : 0;
  const todo = [
    kpi.overdue_count && `${kpi.overdue_count} rent ${kpi.overdue_count === 1 ? "payment is" : "payments are"} overdue`,
    kpi.urgent_requests && `${kpi.urgent_requests} urgent ${kpi.urgent_requests === 1 ? "repair" : "repairs"}`,
    expiring.length && `${expiring.length} ${expiring.length === 1 ? "lease ends" : "leases end"} within 60 days`,
  ].filter(Boolean) as string[];
  const max = Math.max(...series.map((x) => x.expected), 1);
  const dateLine = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" }).format(new Date());

  return (
    <>
      <header className="mb-7">
        <p className="text-sm text-ink-3">{dateLine}</p>
        <h1 className="mt-1 text-[28px] leading-tight font-semibold tracking-[-0.02em] sm:text-[32px]">
          {greeting()}, {s.name.split(" ")[0]}
        </h1>
        <p className="mt-1.5 max-w-2xl text-[15px] text-pretty text-ink-2">
          {todo.length ? `${todo.join(", ")}.` : "Everything is paid and nothing is broken. Enjoy the quiet."}
        </p>
      </header>

      <section aria-label="This month" className="mb-6 grid grid-cols-2 overflow-hidden rounded-xl border border-line bg-surface lg:grid-cols-4">
        {[
          {
            label: `Collected for ${fmtPeriod(period)}`, value: inr(kpi.collected), foot: `of ${inr(kpi.expected)} due, ${pct}%`,
            bar: pct, tone: "bg-moss",
          },
          { label: "Overdue", value: inr(kpi.overdue_amount), foot: `${kpi.overdue_count} unpaid ${kpi.overdue_count === 1 ? "month" : "months"}`, alert: kpi.overdue_count > 0, href: "/rent?status=overdue" },
          { label: "Occupancy", value: `${occ}%`, foot: `${kpi.occupied} of ${kpi.units} units let`, bar: occ, tone: "bg-ink" },
          { label: "Open repairs", value: String(kpi.open_requests), foot: kpi.urgent_requests ? `${kpi.urgent_requests} urgent` : "None urgent", alert: kpi.urgent_requests > 0, href: "/maintenance" },
        ].map((k, i) => {
          const inner = (
            <>
              <p className="text-[13px] text-ink-2">{k.label}</p>
              <p className={cn("mt-1.5 text-2xl font-semibold tracking-tight num sm:text-[28px]", k.alert && "text-brick")}>{k.value}</p>
              {"bar" in k && k.bar !== undefined ? (
                <div className="mt-3 h-1 rounded-full bg-sunken" aria-hidden><div className={cn("bar-x h-1 rounded-full", k.tone)} style={{ width: `${k.bar}%` }} /></div>
              ) : null}
              <p className="mt-2 text-xs text-ink-3 num">{k.foot}</p>
            </>
          );
          const cls = cn("block p-4 sm:p-5", i % 2 === 1 && "border-l border-line", i >= 2 && "border-t border-line lg:border-t-0", i === 2 && "lg:border-l");
          return k.href ? <Link key={k.label} href={k.href} className={cn(cls, "hover:bg-canvas focus-visible:-outline-offset-2")}>{inner}</Link> : <div key={k.label} className={cls}>{inner}</div>;
        })}
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          <Panel title="Overdue rent" flush action={<Link href="/rent?status=overdue" className="text-sm text-ink-2 hover:text-ink">See all</Link>}>
            {overdue.length ? (
              <ul className="divide-y divide-line">
                {overdue.map((o) => (
                  <li key={o.charge_id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium">{o.tenant_name}</p>
                      <p className="flex min-w-0 gap-1 overflow-hidden text-[13px] text-ink-3"><span className="shrink-0">{fmtPeriod(o.period)},</span><span className="min-w-0 max-w-[65%] truncate font-medium text-ink-2" title={o.unit_label}>{o.unit_label}</span><span className="min-w-0 flex-1 truncate">{o.property_name}</span></p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold num">{inr(o.amount - o.paid)}</p>
                      <p className="text-xs text-brick num">{plural(daysBetween(o.due_date, today), "day")} late</p>
                    </div>
                    <PaymentDialog trigger={<Button size="sm" variant="secondary">Record<span className="max-sm:hidden"> payment</span></Button>} charge={{ id: o.charge_id, period: o.period, amount: o.amount, paid: o.paid, tenant_name: o.tenant_name, unit_label: o.unit_label, property_name: o.property_name }} />
                  </li>
                ))}
              </ul>
            ) : <Empty title="No overdue rent" body="Every tenant is paid up to date." />}
          </Panel>

          <Panel title="Buildings" action={<PlanLegend />}>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {props.map((p) => (
                <div key={p.id}>
                  <Link href={`/properties/${p.id}`} className="group mb-2.5 flex items-baseline justify-between gap-2">
                    <span className="min-w-0 flex-1 truncate font-medium group-hover:underline" title={p.name}>{p.name}</span>
                    <span className="max-w-[40%] min-w-0 truncate text-xs text-ink-3">{p.city}</span>
                  </Link>
                  <StackingPlan property={p} compact />
                </div>
              ))}
            </div>
          </Panel>
        </div>

        <div className="grid min-w-0 grid-cols-1 content-start gap-6">
          <Panel title="Rent collected, last 6 months">
            <div className="flex h-40 items-end gap-2" role="img" aria-label={series.map((x) => `${fmtPeriod(x.period)}: ${inr(x.collected)} of ${inr(x.expected)}`).join(". ")}>
              {series.map((x, i) => (
                <div key={x.period} className="flex h-full flex-1 flex-col justify-end gap-1.5">
                  <div className="relative w-full rounded-t-[4px] bg-sunken" style={{ height: `${(x.expected / max) * 100}%` }}>
                    <div className={cn("bar-y absolute inset-x-0 bottom-0 rounded-t-[4px]", x.collected < x.expected ? "bg-brass" : "bg-moss")} style={{ height: `${x.expected ? (x.collected / x.expected) * 100 : 0}%`, animationDelay: `${i * 40}ms` }} />
                  </div>
                  <span className="text-center text-[11px] text-ink-3">{fmtPeriod(x.period).split(" ")[0]}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-ink-3">Grey is rent due. Green is fully collected, brass is a month with rent still owed.</p>
          </Panel>

          <Panel title="Open repairs" flush action={<Link href="/maintenance" className="text-sm text-ink-2 hover:text-ink">See all</Link>}>
            {requests.length ? (
              <ul className="divide-y divide-line">
                {requests.map((r) => (
                  <li key={r.id} className="px-4 py-3 sm:px-5">
                    <div className="flex items-start justify-between gap-3">
                      <p className="font-medium">{r.title}</p>
                      <RequestBadge status={r.status} />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[13px] text-ink-3">
                      <span>{r.property_name} {r.unit_label}</span><PriorityMark priority={r.priority} />
                    </div>
                  </li>
                ))}
              </ul>
            ) : <Empty title="No open repairs" body="New requests from tenants show up here." />}
          </Panel>

          <Panel title="Leases ending soon" flush>
            {expiring.length ? (
              <ul className="divide-y divide-line">
                {expiring.map((l) => {
                  const d = daysBetween(today, l.end_date);
                  return (
                    <li key={l.lease_id}>
                      <Link href={`/properties/${l.property_id}`} className="flex items-center justify-between gap-3 px-4 py-3 hover:bg-canvas sm:px-5">
                        <div className="min-w-0">
                          <p className="truncate font-medium">{l.tenant_name}</p>
                          <p className="truncate text-[13px] text-ink-3">Ends {fmtDate(l.end_date)}, {l.property_name} {l.unit_label}</p>
                        </div>
                        <span className={cn("shrink-0 text-sm num", d <= 30 ? "font-medium text-brick" : "text-ink-2")}>{d < 0 ? "Ended" : d === 0 ? "Today" : plural(d, "day")}</span>
                        <ChevronRight className="size-4 shrink-0 text-ink-3" aria-hidden />
                      </Link>
                    </li>
                  );
                })}
              </ul>
            ) : <Empty title="No leases ending soon" body="Leases ending within 60 days appear here so you can renew or re-let in time." />}
          </Panel>
        </div>
      </div>
    </>
  );
}
