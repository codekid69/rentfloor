import { Building2, KeyRound } from "lucide-react";
import Link from "next/link";
import { demoLogin } from "@/app/actions/auth";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default function Login() {
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Sign in</h1>
      <p className="mt-1 text-sm text-ink-2">Try a demo account with sample data, or use your own.</p>

      <div className="mt-6 grid gap-2.5">
        {([
          ["manager", Building2, "Property manager", "3 buildings, 22 units, rent and repairs"],
          ["tenant", KeyRound, "Tenant", "Pay rent and report a repair"],
        ] as const).map(([role, Icon, title, body]) => (
          <form key={role} action={demoLogin.bind(null, role)}>
            <button className="group flex w-full items-center gap-3.5 rounded-xl border border-line-strong bg-surface p-3.5 text-left transition-colors hover:border-ink">
              <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-brass-soft text-brass"><Icon className="size-5" aria-hidden /></span>
              <span className="min-w-0">
                <span className="block font-medium">Continue as {title.toLowerCase()}</span>
                <span className="block text-[13px] text-ink-3">{body}</span>
              </span>
            </button>
          </form>
        ))}
      </div>

      <div className="my-6 flex items-center gap-3 text-xs text-ink-3"><span className="h-px flex-1 bg-line" />or sign in with email<span className="h-px flex-1 bg-line" /></div>
      <LoginForm />
      <p className="mt-6 text-center text-sm text-ink-2">New here? <Link href="/signup" className="font-medium text-ink underline underline-offset-2">Create an account</Link></p>
    </>
  );
}
