import { sql } from "drizzle-orm";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { logout } from "@/app/actions/auth";
import { DemoBanner } from "@/components/app/demo-banner";
import { Logo } from "@/components/app/logo";
import { SideNav, TabBar } from "@/components/app/nav";
import { db } from "@/db";
import { requireManager } from "@/lib/auth";
import { initials, todayIST } from "@/lib/utils";

export default async function ManagerLayout({ children }: { children: React.ReactNode }) {
  const s = await requireManager();
  const [b] = (await db.execute(sql`
    select
      (select count(*)::int from charges c join leases l on l.id = c.lease_id join units u on u.id = l.unit_id join properties p on p.id = u.property_id
        where p.owner_id = ${s.userId} and c.due_date < ${todayIST()}::date
        and c.amount > coalesce((select sum(amount) from payments where charge_id = c.id), 0)) as overdue,
      (select count(*)::int from maintenance_requests r join units u on u.id = r.unit_id join properties p on p.id = u.property_id
        where p.owner_id = ${s.userId} and r.status <> 'resolved' and r.priority = 'urgent') as urgent`)) as unknown as { overdue: number; urgent: number }[];
  const badges = { "/rent": b?.overdue ?? 0, "/maintenance": b?.urgent ?? 0 };

  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[232px_1fr]">
      <aside className="hidden border-r border-line lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:gap-6 lg:p-4">
        <Link href="/dashboard" className="px-2 pt-1"><Logo /></Link>
        <SideNav badges={badges} />
        <div className="mt-auto flex items-center gap-2.5 rounded-lg px-2 py-2">
          <span className="grid size-8 place-items-center rounded-full bg-ink text-xs font-semibold text-white">{initials(s.name)}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{s.name}</p>
            <p className="text-xs text-ink-3">Property manager</p>
          </div>
          <form action={logout}>
            <button className="rounded-md p-1.5 text-ink-3 hover:bg-sunken hover:text-ink" aria-label="Sign out" title="Sign out">
              <LogOut className="size-4" />
            </button>
          </form>
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-line bg-canvas/95 px-4 backdrop-blur lg:hidden">
        <Link href="/dashboard"><Logo /></Link>
        <form action={logout}>
          <button className="flex h-9 items-center gap-2 rounded-lg px-2 text-sm text-ink-2 hover:bg-sunken">
            <span className="grid size-7 place-items-center rounded-full bg-ink text-[11px] font-semibold text-white">{initials(s.name)}</span>
            Sign out
          </button>
        </form>
      </header>

      <div className="min-w-0">
        {s.demo && <DemoBanner />}
        <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-24 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12">{children}</main>
      </div>
      <TabBar badges={badges} />
    </div>
  );
}
