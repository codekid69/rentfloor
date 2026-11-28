"use client";
import { startTransition, useActionState, useState } from "react";
import { signup } from "@/app/actions/auth";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { cn } from "@/lib/utils";

export function SignupForm() {
  const [state, action, pending] = useActionState(signup, {});
  const [role, setRole] = useState<"manager" | "tenant">("manager");
  return (
    <form
      className="grid gap-4"
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        startTransition(() => action(data));
      }}
    >
      <fieldset>
        <legend className="mb-1.5 text-[13px] font-medium text-ink-2">I am a</legend>
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-sunken p-1">
          {(["manager", "tenant"] as const).map((r) => (
            <label key={r} className={cn("flex h-9 cursor-pointer items-center justify-center rounded-md text-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-brass", role === r ? "bg-surface font-medium shadow-sm" : "text-ink-2")}>
              <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="sr-only" />
              {r === "manager" ? "Property manager" : "Tenant"}
            </label>
          ))}
        </div>
      </fieldset>
      <Field label="Full name"><Input name="name" autoComplete="name" required /></Field>
      <Field label="Email" hint={role === "tenant" ? "Use the email your property manager has on file." : undefined}>
        <Input name="email" type="email" autoComplete="email" required spellCheck={false} />
      </Field>
      <Field label="Password" hint="At least 8 characters."><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
      {state.error && <p role="alert" className="rounded-lg bg-brick-soft px-3 py-2 text-sm text-brick">{state.error}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Creating account…" : "Create account"}</Button>
    </form>
  );
}
