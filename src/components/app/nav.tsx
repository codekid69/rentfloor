"use client";
import { Building2, Gauge, IndianRupee, Users, Wrench } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

export const NAV = [
  { href: "/dashboard", label: "Overview", icon: Gauge },
  { href: "/properties", label: "Properties", icon: Building2 },
  { href: "/tenants", label: "Tenants", icon: Users },
  { href: "/rent", label: "Rent", icon: IndianRupee },
  { href: "/maintenance", label: "Repairs", icon: Wrench },
];

export function SideNav({ badges }: { badges: Partial<Record<string, number>> }) {
  const path = usePathname();
  return (
    <nav className="grid gap-0.5" aria-label="Main">
      {NAV.map(({ href, label, icon: Icon }) => {
        const active = path === href || path.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} aria-current={active ? "page" : undefined}
            className={cn("press flex h-9 items-center gap-3 rounded-lg px-3 text-sm",
              active ? "bg-surface font-medium text-ink shadow-[0_0_0_1px_var(--line)]" : "text-ink-2 hover:bg-sunken hover:text-ink")}>
            <Icon className={cn("size-4", active && "text-brass")} aria-hidden />
            <span className="flex-1">{label}</span>
            {!!badges[href] && <span className="rounded-full bg-brick px-1.5 text-[11px] leading-5 font-semibold text-white num">{badges[href]}<span className="sr-only"> need attention</span></span>}
          </Link>
        );
      })}
    </nav>
  );
}

export function TabBar({ badges }: { badges: Partial<Record<string, number>> }) {
  const path = usePathname();
  return (
    <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-30 chrome border-t border-line pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="grid grid-cols-5">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = path === href || path.startsWith(`${href}/`);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined}
                className={cn("press relative flex h-14 flex-col items-center justify-center gap-0.5 text-[11px]", active ? "font-medium text-ink" : "text-ink-3")}>
                <Icon className={cn("size-5", active && "text-brass")} aria-hidden />
                {label}
                {!!badges[href] && <><span aria-hidden className="absolute top-2 left-[calc(50%+6px)] size-2 rounded-full bg-brick" /><span className="sr-only">, {badges[href]} need attention</span></>}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
