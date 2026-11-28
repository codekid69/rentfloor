"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Select } from "@/components/ui/field";
import { fmtPeriod } from "@/lib/utils";

export function MonthPicker({ periods, value }: { periods: string[]; value: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  return (
    <Select aria-label="Month" className="h-9 w-44" value={value} onChange={(e) => {
      const p = new URLSearchParams(sp);
      if (e.target.value) p.set("month", e.target.value); else p.delete("month");
      router.push(`${path}?${p}`);
    }}>
      <option value="">All months</option>
      {periods.map((p) => <option key={p} value={p}>{fmtPeriod(p)}</option>)}
    </Select>
  );
}
