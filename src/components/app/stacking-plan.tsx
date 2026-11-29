import Link from "next/link";
import type { PropertyCard, UnitState } from "@/lib/data";
import { cn } from "@/lib/utils";

const cell: Record<UnitState, string> = {
  paid: "bg-moss-soft text-moss-ink border-moss/25",
  due: "bg-amber-soft text-amber-ink border-amber/30",
  overdue: "bg-brick text-white border-brick",
  vacant: "text-ink-3 border-dashed border-line-strong bg-[repeating-linear-gradient(135deg,var(--vacant)_0_6px,transparent_6px_12px)]",
};
const stateLabel: Record<UnitState, string> = { paid: "rent paid", due: "rent due", overdue: "rent overdue", vacant: "vacant" };

function floorName(f: number) {
  if (f === 0) return "G";
  if (f < 0) return `B${-f}`;
  return String(f);
}

/**
 * The building drawn as its floors, top floor first. Each unit is a cell coloured by its rent state,
 * so one look answers "who has not paid, and what is empty".
 */
export function StackingPlan({ property, compact, linkUnits = true }: { property: PropertyCard; compact?: boolean; linkUnits?: boolean }) {
  const floors = [...new Set(property.units.map((u) => u.floor))].sort((a, b) => b - a);
  const width = Math.max(...floors.map((f) => property.units.filter((u) => u.floor === f).length), 1);
  let i = 0;
  return (
    // Cells never shrink below 2.75rem; a very wide floor scrolls sideways instead of crushing labels.
    <div className="-m-1 overflow-x-auto p-1">
    <div className="grid min-w-fit gap-1.5" role="list" aria-label={`Units in ${property.name}`}>
      {floors.map((f) => (
        <div key={f} className="flex items-stretch gap-1.5">
          <span className="w-5 shrink-0 self-center text-right text-[11px] font-medium text-ink-3 num" aria-hidden>{floorName(f)}</span>
          <div className="grid flex-1 gap-1.5" style={{ gridTemplateColumns: `repeat(${width}, minmax(2.75rem, 1fr))` }}>
            {property.units.filter((u) => u.floor === f).map((u) => {
              const body = (
                <>
                  <span className="block truncate font-semibold num">{u.label}</span>
                  {!compact && (
                    <span className={cn("block truncate text-[11px]", u.state === "overdue" ? "text-white/85" : "opacity-80")}>
                      {u.tenant_name ? u.tenant_name.split(" ")[0] : "Vacant"}
                    </span>
                  )}
                </>
              );
              const cls = cn("plan-cell block min-w-0 overflow-hidden rounded-md border px-2 text-xs leading-tight", compact ? "py-1.5" : "py-2", cell[u.state]);
              const label = `Unit ${u.label}, ${u.tenant_name ?? "no tenant"}, ${stateLabel[u.state]}`;
              const style = { animationDelay: `${Math.min(i++ * 18, 400)}ms` };
              return linkUnits ? (
                <div key={u.id} role="listitem" className="min-w-0">
                  <Link href={`/properties/${property.id}#unit-${u.id}`} aria-label={label} title={u.label} style={style}
                    className={cn(cls, "h-full transition-[translate,box-shadow,filter] duration-150 ease-out hover:-translate-y-px hover:shadow-[var(--shadow-lift)] hover:brightness-[0.97] focus-visible:-translate-y-px active:translate-y-0 active:duration-75 motion-reduce:hover:translate-y-0 motion-reduce:focus-visible:translate-y-0")}>
                    {body}
                  </Link>
                </div>
              ) : (
                <div key={u.id} role="listitem" className={cls} aria-label={label} title={u.label} style={style}>{body}</div>
              );
            })}
          </div>
        </div>
      ))}
      <div className="ml-6.5 h-1 rounded-full bg-ink/80" aria-hidden />
    </div>
    </div>
  );
}

export function PlanLegend() {
  const items: [UnitState, string][] = [["paid", "Paid"], ["due", "Due"], ["overdue", "Overdue"], ["vacant", "Vacant"]];
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-2">
      {items.map(([s, l]) => (
        <li key={s} className="flex items-center gap-1.5">
          <span className={cn("size-3 rounded-[3px] border", cell[s])} aria-hidden />{l}
        </li>
      ))}
    </ul>
  );
}
