import { Logo } from "@/components/app/logo";

const demoFloors: ("p" | "d" | "o" | "v")[][] = [["p", "p", "v"], ["p", "o", "p"], ["d", "p", "p"], ["p", "v", "p"]];
const tone = { p: "bg-moss-soft border-moss/25", d: "bg-amber-soft border-amber/30", o: "bg-brick border-brick", v: "border-dashed border-white/30" };

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_minmax(440px,40%)]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-ink p-10 text-white lg:flex">
        <Logo className="text-white" />
        <div className="max-w-md">
          <div className="mb-10 grid w-64 gap-1.5" aria-hidden>
            {demoFloors.map((f, i) => (
              <div key={i} className="grid grid-cols-3 gap-1.5">
                {f.map((c, j) => <div key={j} className={`plan-cell h-9 rounded-md border ${tone[c]}`} style={{ animationDelay: `${(i * 3 + j) * 40}ms` }} />)}
              </div>
            ))}
            <div className="h-1 rounded-full bg-white/70" />
          </div>
          <h2 className="text-[34px] leading-[1.1] font-semibold tracking-[-0.02em] text-balance">Every flat, every rupee, every leaking tap, on one screen.</h2>
          <p className="mt-4 text-[15px] leading-relaxed text-white/70">
            Rentfloor keeps rent, leases, tenants and repairs together for landlords and property managers. Tenants get their own portal to pay and report issues.
          </p>
        </div>
        <p className="text-xs text-white/50">Built by Yash Bisht as a full-stack assignment.</p>
      </aside>
      <main className="flex flex-col px-4 py-8 sm:px-10 lg:justify-center">
        <div className="mb-10 lg:hidden"><Logo /></div>
        <div className="mx-auto w-full max-w-sm">{children}</div>
      </main>
    </div>
  );
}
