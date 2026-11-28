import Link from "next/link";
import { PropertyDialog } from "@/components/app/forms";
import { PlanLegend, StackingPlan } from "@/components/app/stacking-plan";
import { Empty, PageHeader, Panel } from "@/components/ui/page";
import { requireManager } from "@/lib/auth";
import { listProperties } from "@/lib/data";
import { inr } from "@/lib/utils";

export const metadata = { title: "Properties" };

export default async function Properties() {
  const s = await requireManager();
  const props = await listProperties(s.userId);
  const units = props.reduce((n, p) => n + p.units.length, 0);

  return (
    <>
      <PageHeader title="Properties" sub={props.length ? `${props.length} buildings, ${units} units` : undefined} actions={<PropertyDialog />} />
      {props.length ? (
        <>
          <div className="mb-4"><PlanLegend /></div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {props.map((p) => {
              const let_ = p.units.filter((u) => u.state !== "vacant").length;
              const overdue = p.units.filter((u) => u.state === "overdue").length;
              return (
                <Link key={p.id} href={`/properties/${p.id}`} className="group rounded-xl border border-line bg-surface p-4 transition-colors hover:border-line-strong sm:p-5">
                  <div className="mb-4 flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="truncate text-lg font-semibold tracking-tight group-hover:underline">{p.name}</h2>
                      <p className="truncate text-sm text-ink-3">{p.address}, {p.city}</p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="font-semibold num">{inr(p.rent_roll)}</p>
                      <p className="text-xs text-ink-3">rent per month</p>
                    </div>
                  </div>
                  {p.units.length ? <StackingPlan property={p} linkUnits={false} /> : (
                    <p className="rounded-lg border border-dashed border-line-strong px-3 py-6 text-center text-sm text-ink-3">No units yet. Open the property to add them.</p>
                  )}
                  <p className="mt-3 text-[13px] text-ink-2 num">
                    {let_} of {p.units.length} let{overdue ? <span className="text-brick">, {overdue} overdue</span> : null}
                  </p>
                </Link>
              );
            })}
          </div>
        </>
      ) : (
        <Panel><Empty title="No properties yet" body="Add a building to start tracking its units, tenants and rent." action={<PropertyDialog />} /></Panel>
      )}
    </>
  );
}
