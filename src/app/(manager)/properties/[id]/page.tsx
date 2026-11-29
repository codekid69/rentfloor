import { ChevronLeft, Wrench } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  DeletePropertyDialog, DeleteUnitDialog, EndLeaseDialog, LeaseDialog, PropertyDialog, UnitDialog,
} from "@/components/app/forms";
import { PlanLegend, StackingPlan } from "@/components/app/stacking-plan";
import { UnitHashFocus } from "@/components/app/unit-hash-focus";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Empty, Panel } from "@/components/ui/page";
import { requireManager } from "@/lib/auth";
import { getFormOptions, getPropertyUnits, listProperties } from "@/lib/data";
import { fmtDate, inr } from "@/lib/utils";

export default async function PropertyPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const s = await requireManager();
  const [[p], units, opts] = await Promise.all([listProperties(s.userId, id), getPropertyUnits(s.userId, id), getFormOptions(s.userId)]);
  if (!p) notFound();
  const let_ = units.filter((u) => u.lease_id).length;
  const owed = units.reduce((n, u) => n + u.balance, 0);

  return (
    <>
      <UnitHashFocus />
      <Link href="/properties" className="mb-3 inline-flex items-center gap-1 text-sm text-ink-2 hover:text-ink"><ChevronLeft className="size-4" />Properties</Link>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[28px] leading-tight font-semibold tracking-[-0.02em] sm:text-[32px]">{p.name}</h1>
          <p className="mt-1 text-sm text-ink-2">{p.address}, {p.city}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <DeletePropertyDialog id={p.id} name={p.name} />
          <PropertyDialog property={p} trigger={<Button variant="secondary">Edit</Button>} />
          <UnitDialog propertyId={p.id} />
        </div>
      </header>

      <div className="mb-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <Panel title="Stacking plan" action={<PlanLegend />}>
          {p.units.length ? <StackingPlan property={p} /> : <Empty title="No units yet" body="Add the flats, shops or villas in this property." action={<UnitDialog propertyId={p.id} />} />}
        </Panel>
        <Panel title="At a glance">
          <dl className="grid gap-3 text-sm">
            {[
              ["Units let", `${let_} of ${units.length}`],
              ["Rent roll", `${inr(p.rent_roll)} per month`],
              ["Owed to you", inr(owed)],
              ["Open repairs", String(units.reduce((n, u) => n + u.open_requests, 0))],
            ].map(([k, v]) => (
              <div key={k} className="flex justify-between gap-3 border-b border-line pb-3 last:border-0 last:pb-0">
                <dt className="text-ink-2">{k}</dt><dd className="font-medium num">{v}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      <Panel title="Units" flush>
        {units.length ? (
          <ul className="divide-y divide-line">
            {units.map((u) => (
              <li key={u.id} id={`unit-${u.id}`} className="grid scroll-mt-20 gap-3 px-4 py-4 transition-colors duration-700 data-[active-unit]:bg-brass-soft sm:grid-cols-[minmax(88px,11rem)_minmax(0,1fr)_auto] sm:items-center sm:px-5">
                <div className="min-w-0">
                  <p className="truncate text-lg font-semibold num" title={u.label}>{u.label}</p>
                  <p className="text-xs text-ink-3">{u.bedrooms ? `${u.bedrooms} BHK` : "Studio"}{u.area_sqft ? `, ${u.area_sqft}\u00a0sq\u00a0ft` : ""}</p>
                </div>
                <div className="min-w-0">
                  {u.lease_id ? (
                    <>
                      <p className="flex flex-wrap items-center gap-2 font-medium">
                        {u.tenant_name}
                        {u.balance > 0 && <Badge tone="brick">{inr(u.balance)} owed</Badge>}
                        {u.open_requests > 0 && <Badge tone="amber"><Wrench className="size-3" />{u.open_requests}</Badge>}
                      </p>
                      <p className="text-[13px] text-ink-3 num">{inr(u.monthly_rent!)} a month, lease ends {fmtDate(u.end_date!)}</p>
                    </>
                  ) : (
                    <>
                      <p className="font-medium text-ink-2">Vacant</p>
                      <p className="text-[13px] text-ink-3 num">Asking {inr(u.market_rent)} a month</p>
                    </>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1 sm:justify-end">
                  {u.lease_id ? (
                    <EndLeaseDialog id={u.lease_id} who={u.tenant_name!} />
                  ) : (
                    <LeaseDialog units={opts.units} tenants={opts.freeTenants} unitId={u.id} trigger={<Button size="sm" variant="secondary">Let this unit</Button>} />
                  )}
                  <UnitDialog propertyId={p.id} unit={u} />
                  {!u.lease_id && <DeleteUnitDialog id={u.id} label={u.label} />}
                </div>
              </li>
            ))}
          </ul>
        ) : <Empty title="No units yet" body="Add units to start letting them." />}
      </Panel>
    </>
  );
}
