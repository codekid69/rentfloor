"use server";
import { sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { payments, requests } from "@/db/schema";
import { requireTenant } from "@/lib/auth";
import { todayIST } from "@/lib/utils";
import { firstIssue, NOT_FOUND, uuid, type FormState } from "./guards";

/** Demo checkout: no gateway is called. It records the remaining balance as an online payment. */
export async function payCharge(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireTenant();
  const chargeId = form.get("chargeId")?.toString() ?? "";
  if (!uuid.test(chargeId)) return { error: NOT_FOUND };
  return db.transaction(async (tx) => {
    const [c] = await tx.execute(sql`select c.id, c.amount from charges c
      join leases l on l.id = c.lease_id join tenants t on t.id = l.tenant_id
      where c.id = ${chargeId} and t.user_id = ${s.userId} for update of c`) as unknown as { amount: number }[];
    if (!c) return { error: NOT_FOUND };
    const [{ paid }] = await tx.execute(sql`select coalesce(sum(amount),0)::int as paid from payments where charge_id = ${chargeId}`) as unknown as { paid: number }[];
    const remaining = c.amount - paid;
    if (remaining <= 0) return { error: "This month is already paid." };
    const ref = `RF${Date.now().toString(36).toUpperCase()}`;
    await tx.insert(payments).values({ chargeId, amount: remaining, method: "online", reference: ref, paidOn: todayIST(), recordedBy: s.userId });
    revalidatePath("/portal");
    revalidatePath("/rent");
    revalidatePath("/dashboard");
    return { ok: true, message: `Paid ₹${remaining.toLocaleString("en-IN")}. Reference ${ref}.` };
  });
}

const reqSchema = z.object({
  title: z.string().trim().min(3, "Describe the issue in a few words.").max(100),
  description: z.string().trim().max(1000).default(""),
  priority: z.enum(["low", "normal", "urgent"]),
});

export async function raiseRequest(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireTenant();
  const parsed = reqSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  // The unit comes from the tenant's own active lease, never from the form.
  const [lease] = await db.execute(sql`select l.unit_id from leases l join tenants t on t.id = l.tenant_id
    where t.user_id = ${s.userId} and l.status = 'active' limit 1`) as unknown as { unit_id: string }[];
  if (!lease) return { error: "You need an active lease to raise a request." };
  await db.insert(requests).values({ ...parsed.data, unitId: lease.unit_id, createdBy: s.userId });
  revalidatePath("/portal");
  revalidatePath("/maintenance");
  revalidatePath("/dashboard");
  return { ok: true, message: "Request sent to your property manager." };
}
