import { Search } from "lucide-react";
import Link from "next/link";
import { DeleteTenantDialog, LeaseDialog, TenantDialog } from "@/components/app/forms";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { Empty, PageHeader, Panel } from "@/components/ui/page";
import { requireManager } from "@/lib/auth";
import { getFormOptions, listTenants } from "@/lib/data";
import { fmtDate, initials, inr } from "@/lib/utils";

export const metadata = { title: "Tenants" };

export default async function Tenants({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const s = await requireManager();
  const { q = "" } = await searchParams;
  const [all, opts] = await Promise.all([listTenants(s.userId), getFormOptions(s.userId)]);
  const needle = q.trim().toLowerCase();
  const list = needle
    ? all.filter((t) => [t.name, t.email, t.phone ?? "", t.property_name ?? "", t.unit_label ?? ""].some((v) => v.toLowerCase().includes(needle)))
    : all;
  const owed = all.reduce((n, t) => n + t.balance, 0);

  return (
    <>
      <PageHeader title="Tenants" sub={`${all.length} tenants, ${all.filter((t) => t.lease_id).length} with an active lease${owed ? `, ${inr(owed)} owed` : ""}`}
        actions={<><LeaseDialog units={opts.units} tenants={opts.freeTenants} /><TenantDialog /></>} />

      <form className="relative mb-4 max-w-sm" role="search">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
        <Input name="q" defaultValue={q} placeholder="Search name, email, phone or unit" aria-label="Search tenants" className="pl-9" type="search" />
      </form>

      <Panel flush>
        {list.length ? (
          <ul className="divide-y divide-line">
            {list.map((t) => (
              <li key={t.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 px-4 py-4 sm:px-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)_120px_auto] md:items-center">
                <div className="col-span-2 flex min-w-0 items-center gap-3 md:col-span-1">
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sunken text-xs font-semibold text-ink-2">{initials(t.name)}</span>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-medium">
                      {t.name}
                      {t.has_login && <Badge tone="brass">Uses portal</Badge>}
                    </p>
                    <p className="flex min-w-0 flex-wrap gap-x-1 text-[13px] text-ink-3"><span className="min-w-0 max-w-full truncate" title={t.email}>{t.email}{t.phone ? "," : ""}</span>{t.phone && <span className="shrink-0">{t.phone}</span>}</p>
                  </div>
                </div>
                <div className="col-span-2 min-w-0 pl-12 text-sm md:col-span-1 md:pl-0">
                  {t.lease_id ? (
                    <>
                      <Link href={`/properties/${t.property_id}`} className="font-medium hover:underline">{t.property_name} {t.unit_label}</Link>
                      <p className="text-[13px] text-ink-3 num">{inr(t.monthly_rent!)} a month, until {fmtDate(t.end_date!)}</p>
                    </>
                  ) : <p className="text-ink-3">No active lease</p>}
                </div>
                <div className="pl-12 text-sm md:pl-0 md:text-right">
                  {t.balance > 0
                    ? <Link href={`/rent?tenant=${t.id}&status=unpaid`} className="font-semibold text-brick num hover:underline">{inr(t.balance)} owed</Link>
                    : t.lease_id ? <span className="text-moss">Paid up</span> : null}
                </div>
                <div className="flex items-center justify-end gap-1">
                  {!t.lease_id && opts.units.some((u) => !u.occupied) && (
                    <LeaseDialog units={opts.units} tenants={opts.freeTenants} tenantId={t.id} trigger={<Button size="sm" variant="secondary">Start lease</Button>} />
                  )}
                  <TenantDialog tenant={t} />
                  {!t.lease_id && <DeleteTenantDialog id={t.id} name={t.name} />}
                </div>
              </li>
            ))}
          </ul>
        ) : needle ? (
          <Empty title={`No tenants match "${q}"`} body="Try a shorter search, or search by unit number." action={<Link href="/tenants" className="text-sm font-medium underline">Clear search</Link>} />
        ) : (
          <Empty title="No tenants yet" body="Add a tenant, then start a lease to begin charging rent." action={<TenantDialog />} />
        )}
      </Panel>
    </>
  );
}
