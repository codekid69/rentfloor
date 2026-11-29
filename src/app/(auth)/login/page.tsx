import Link from "next/link";
import { DemoButtons } from "./demo-buttons";
import { LoginForm } from "./login-form";

export const metadata = { title: "Sign in" };

export default function Login() {
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Sign in</h1>
      <p className="mt-1 text-sm text-ink-2">Try a demo account with sample data, or use your own.</p>

      <DemoButtons />

      <div className="my-6 flex items-center gap-3 text-xs text-ink-3"><span className="h-px flex-1 bg-line" />or sign in with email<span className="h-px flex-1 bg-line" /></div>
      <LoginForm />
      <p className="mt-6 text-center text-sm text-ink-2">New here? <Link href="/signup" className="font-medium text-ink underline underline-offset-2">Create an account</Link></p>
    </>
  );
}
