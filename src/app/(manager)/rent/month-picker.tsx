"use client";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Select } from "@/components/ui/field";
import { fmtPeriod } from "@/lib/utils";

export function MonthPicker({ periods, value }: { periods: string[]; value: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  // Show the chosen month straight away; the server render catches up behind it.
  const [chosen, setChosen] = useState(value);
  useEffect(() => setChosen(value), [value]);
  return (
    <Select aria-label="Month" aria-busy={pending} className="h-9 w-44 aria-busy:opacity-70" value={chosen} onChange={(e) => {
      const v = e.target.value;
      setChosen(v);
      const p = new URLSearchParams(sp);
      if (v) p.set("month", v); else p.delete("month");
      start(() => router.push(`${path}?${p}`));
    }}>
      <option value="">All months</option>
      {periods.map((p) => <option key={p} value={p}>{fmtPeriod(p)}</option>)}
    </Select>
  );
}
