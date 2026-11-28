import Link from "next/link";
import { SignupForm } from "./signup-form";

export const metadata = { title: "Create account" };

export default function Signup() {
  return (
    <>
      <h1 className="text-[28px] font-semibold tracking-[-0.02em]">Create your account</h1>
      <p className="mt-1 text-sm text-ink-2">Managers start with an empty workspace. Tenants join with the email their manager added.</p>
      <div className="mt-6"><SignupForm /></div>
      <p className="mt-6 text-center text-sm text-ink-2">Already have an account? <Link href="/login" className="font-medium text-ink underline underline-offset-2">Sign in</Link></p>
    </>
  );
}
