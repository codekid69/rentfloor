import Link from "next/link";
import { PaymentDialog } from "@/components/app/forms";
import { ChargeBadge } from "@/components/ui/badge";
import { Empty, PageHeader, Panel } from "@/components/ui/page";
import { LinkTabs } from "@/components/ui/tabs";
import { requireManager } from "@/lib/auth";
import { listCharges, listPeriods } from "@/lib/data";
import { cn, fmtDate, fmtPeriod, inr } from "@/lib/utils";
import { MonthPicker } from "./month-picker";

export const metadata = { title: "Rent" };

const STATUSES = ["unpaid", "overdue", "paid", "all"] as const;

export default async function Rent({ searchParams }: { searchParams: Promise<{ status?: string; month?: string; tenant?: string }> }) {
  const s = await requireManager();
  const sp = await searchParams;
  const status = (STATUSES as readonly string[]).includes(sp.status ?? "") ? sp.status! : "unpaid";
  const month = /^\d{4}-\d{2}$/.test(sp.month ?? "") ? sp.month : undefined;
  const tenant = /^[0-9a-f-]{36}$/i.test(sp.tenant ?? "") ? sp.tenant : undefined;

  const [all, periods] = await Promise.all([listCharges(s.userId, { period: month, tenantId: tenant }), listPeriods(s.userId)]);
  const rows = status === "all" ? all : status === "unpaid" ? all.filter((r) => r.status !== "paid") : all.filter((r) => r.status === status);
  const count = (st: string) => (st === "all" ? all.length : st === "unpaid" ? all.filter((r) => r.status !== "paid").length : all.filter((r) => r.status === st).length);
  const qs = (st: string) => {
    const p = new URLSearchParams({ status: st });
    if (month) p.set("month", month);
    if (tenant) p.set("tenant", tenant);
    return `/rent?${p}`;
  };
  const due = rows.reduce((n, r) => n + r.amount, 0);
  const got = rows.reduce((n, r) => n + Math.min(r.paid, r.amount), 0);
  const tenantName = tenant ? all[0]?.tenant_name : undefined;

  return (
    <>
      <PageHeader title="Rent" sub="Charges are created on the 1st of each month for every active lease. Record payments as they come in." />

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <LinkTabs label="Filter by status" active={status} items={[
          { value: "unpaid", label: "Unpaid", count: count("unpaid"), href: qs("unpaid") },
          { value: "overdue", label: "Overdue", count: count("overdue"), href: qs("overdue") },
          { value: "paid", label: "Paid", count: count("paid"), href: qs("paid") },
          { value: "all", label: "All", count: count("all"), href: qs("all") },
        ]} />
        <MonthPicker periods={periods.map((p) => p.period)} value={month ?? ""} />
      </div>

      {tenantName && (
        <p className="mb-4 text-sm text-ink-2">Showing rent for <span className="font-medium text-ink">{tenantName}</span>. <Link href={`/rent?status=${status}`} className="underline">Show everyone</Link></p>
      )}

      <Panel flush>
        {rows.length ? (
          <>
            <div className="hidden grid-cols-[100px_minmax(0,1.4fr)_100px_110px_110px_110px_150px] gap-4 border-b border-line px-5 py-2.5 text-xs font-medium text-ink-3 xl:grid">
              <span>Month</span><span>Tenant</span><span>Due on</span><span className="text-right">Rent</span><span className="text-right">Received</span><span>Status</span><span />
            </div>
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 px-4 py-3 sm:px-5 xl:grid-cols-[100px_minmax(0,1.4fr)_100px_110px_110px_110px_150px]">
                  <span className="order-2 text-[13px] text-ink-3 xl:order-none xl:text-sm xl:text-ink">{fmtPeriod(r.period)}</span>
                  <div className="order-1 min-w-0 xl:order-none">
                    <p className="truncate font-medium">{r.tenant_name}</p>
                    <p className="flex min-w-0 gap-1 overflow-hidden text-[13px] text-ink-3"><span className="min-w-0 max-w-[65%] truncate font-medium text-ink-2" title={r.unit_label}>{r.unit_label}</span><span className="min-w-0 flex-1 truncate">{r.property_name}</span></p>
                  </div>
                  <span className="hidden text-sm text-ink-2 xl:block num">{fmtDate(r.due_date)}</span>
                  <span className="order-1 text-right font-semibold num xl:order-none xl:font-normal">{inr(r.amount)}</span>
                  <span className={cn("hidden text-right text-sm num xl:block", r.paid === 0 && "text-ink-3")}>{r.paid ? inr(r.paid) : "None"}</span>
                  <span className="order-2 justify-self-end xl:order-none xl:justify-self-start"><ChargeBadge status={r.status} /></span>
                  <div className="order-3 col-span-2 flex justify-end xl:order-none xl:col-span-1">
                    {r.status !== "paid"
                      ? <PaymentDialog charge={r} />
                      : <span className="text-xs text-ink-3">Paid {r.last_paid_on ? fmtDate(r.last_paid_on) : ""}</span>}
                  </div>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap justify-end gap-x-6 gap-y-1 border-t border-line px-5 py-3 text-sm num">
              <span className="text-ink-2">Rent <span className="font-semibold text-ink">{inr(due)}</span></span>
              <span className="text-ink-2">Received <span className="font-semibold text-ink">{inr(got)}</span></span>
              <span className="text-ink-2">Outstanding <span className={cn("font-semibold", due - got ? "text-brick" : "text-ink")}>{inr(due - got)}</span></span>
            </div>
          </>
        ) : (
          !periods.length ? (
            <Empty title="No rent yet" body="Rent is charged every month once a lease is active. Add a tenant and start a lease to begin."
              action={<Link href="/tenants" className="text-sm font-medium underline underline-offset-2">Go to tenants</Link>} />
          ) : (
            <Empty
              title={status === "overdue" ? "Nothing overdue" : status === "unpaid" ? "All rent is paid" : "No rent charges here"}
              body={status === "all" ? "No charges for this month." : "Change the filter to see other months or statuses."} />
          )
        )}
      </Panel>
    </>
  );
}
