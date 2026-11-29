"use server";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { leases, payments, properties, requests, tenants, units } from "@/db/schema";
import { requireManager } from "@/lib/auth";
import { todayIST } from "@/lib/utils";
import {
  firstIssue, NOT_FOUND, ownsLease, ownsProperty, ownsRequest, ownsTenant, ownsUnit, uuid, type FormState,
} from "./guards";

const id = z.string().regex(uuid, "Invalid id.");
const money = (label: string) => z.coerce.number({ message: `${label} must be a number.` })
  .int(`${label} must be a whole number of rupees.`).min(0, `${label} cannot be negative.`)
  .max(10_000_000, `${label} can be at most ₹1,00,00,000.`);
const isoDate = (label: string) => z.string().regex(/^\d{4}-\d{2}-\d{2}$/, `Pick a ${label}.`);
const optional = (s: z.ZodString) => z.preprocess((v) => (v === "" ? undefined : v), s.optional());

const done = (message: string, ...paths: string[]): FormState => {
  for (const p of paths) revalidatePath(p, "layout");
  return { ok: true, message };
};

/* -------------------------------- properties -------------------------------- */

const propertySchema = z.object({
  name: z.string().trim().min(2, "Give the property a name.").max(80, "Keep the name under 80 characters."),
  address: z.string().trim().min(4, "Enter the street address.").max(200, "Keep the address under 200 characters."),
  city: z.string().trim().min(2, "Enter the city.").max(60, "Keep the city under 60 characters."),
});

export async function saveProperty(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const parsed = propertySchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const pid = form.get("id")?.toString();
  if (pid) {
    if (!uuid.test(pid) || !(await ownsProperty(s.userId, pid))) return { error: NOT_FOUND };
    await db.update(properties).set(parsed.data).where(eq(properties.id, pid));
    return done("Property saved.", "/properties", "/dashboard");
  }
  await db.insert(properties).values({ ...parsed.data, ownerId: s.userId });
  return done("Property added.", "/properties", "/dashboard");
}

export async function deleteProperty(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const pid = id.safeParse(form.get("id"));
  if (!pid.success || !(await ownsProperty(s.userId, pid.data))) return { error: NOT_FOUND };
  const [active] = (await db.execute(sql`select 1 from leases l join units u on u.id = l.unit_id
    where u.property_id = ${pid.data} and l.status = 'active' limit 1`)) as unknown as unknown[];
  if (active) return { error: "End the active leases in this property before deleting it." };
  await db.delete(properties).where(eq(properties.id, pid.data));
  return done("Property deleted.", "/properties", "/dashboard");
}

/* ----------------------------------- units ----------------------------------- */

const unitSchema = z.object({
  label: z.string().trim().min(1, "Enter a unit number, like 101 or A-2.").max(20, "Keep the unit number under 20 characters."),
  floor: z.coerce.number({ message: "Floor must be a number." }).int("Floor must be a whole number.").min(-2, "Floor can be -2 (basement) to 80.").max(80, "Floor can be -2 (basement) to 80."),
  bedrooms: z.coerce.number({ message: "Bedrooms must be a number." }).int("Bedrooms must be a whole number.").min(0, "Bedrooms can be 0 to 10.").max(10, "Bedrooms can be 0 to 10."),
  areaSqft: z.preprocess((v) => (v === "" ? null : v), z.coerce.number({ message: "Area must be a number." }).int("Area must be a whole number.").min(50, "Area must be at least 50 sq ft.").max(100000, "Area can be at most 1,00,000 sq ft.").nullable()),
  marketRent: money("Rent"),
});

export async function saveUnit(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const parsed = unitSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const propertyId = id.safeParse(form.get("propertyId"));
  if (!propertyId.success || !(await ownsProperty(s.userId, propertyId.data))) return { error: NOT_FOUND };
  const uid = form.get("id")?.toString();
  try {
    if (uid) {
      if (!uuid.test(uid) || !(await ownsUnit(s.userId, uid))) return { error: NOT_FOUND };
      await db.update(units).set(parsed.data).where(and(eq(units.id, uid), eq(units.propertyId, propertyId.data)));
      return done("Unit saved.", "/properties", "/dashboard");
    }
    await db.insert(units).values({ ...parsed.data, propertyId: propertyId.data });
  } catch (e) {
    if (String((e as { cause?: { code?: string } }).cause?.code ?? (e as { code?: string }).code) === "23505") {
      return { error: `Unit ${parsed.data.label} already exists in this property.` };
    }
    throw e;
  }
  return done("Unit added.", "/properties", "/dashboard");
}

export async function deleteUnit(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const uid = id.safeParse(form.get("id"));
  if (!uid.success || !(await ownsUnit(s.userId, uid.data))) return { error: NOT_FOUND };
  const [active] = await db.select({ id: leases.id }).from(leases)
    .where(and(eq(leases.unitId, uid.data), eq(leases.status, "active"))).limit(1);
  if (active) return { error: "This unit has an active lease. End the lease first." };
  await db.delete(units).where(eq(units.id, uid.data));
  return done("Unit deleted.", "/properties", "/dashboard");
}

/* ---------------------------------- tenants ---------------------------------- */

const tenantSchema = z.object({
  name: z.string().trim().min(2, "Enter the tenant's full name.").max(80, "Keep the name under 80 characters."),
  email: z.string().trim().toLowerCase().email("Enter a valid email. The tenant uses it to sign in."),
  phone: optional(z.string().trim().regex(/^[+\d][\d\s-]{7,15}$/, "Enter a valid phone number.")),
});

export async function saveTenant(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const parsed = tenantSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const tid = form.get("id")?.toString();
  const dup = await db.select({ id: tenants.id }).from(tenants)
    .where(sql`${tenants.ownerId} = ${s.userId} and lower(${tenants.email}) = ${parsed.data.email} ${tid ? sql`and ${tenants.id} <> ${tid}` : sql``}`);
  if (dup.length) return { error: "You already have a tenant with this email." };
  const values = { ...parsed.data, phone: parsed.data.phone ?? null };
  if (tid) {
    if (!uuid.test(tid) || !(await ownsTenant(s.userId, tid))) return { error: NOT_FOUND };
    await db.update(tenants).set(values).where(eq(tenants.id, tid));
    return done("Tenant saved.", "/tenants");
  }
  await db.insert(tenants).values({ ...values, ownerId: s.userId });
  return done("Tenant added.", "/tenants");
}

export async function deleteTenant(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const tid = id.safeParse(form.get("id"));
  if (!tid.success || !(await ownsTenant(s.userId, tid.data))) return { error: NOT_FOUND };
  const [active] = await db.select({ id: leases.id }).from(leases)
    .where(and(eq(leases.tenantId, tid.data), eq(leases.status, "active"))).limit(1);
  if (active) return { error: "This tenant has an active lease. End the lease first." };
  await db.delete(tenants).where(eq(tenants.id, tid.data));
  return done("Tenant removed.", "/tenants", "/rent");
}

/* ----------------------------------- leases ----------------------------------- */

const leaseSchema = z.object({
  unitId: id, tenantId: id,
  startDate: isoDate("start date"), endDate: isoDate("end date"),
  monthlyRent: money("Monthly rent").refine((n) => n > 0, "Monthly rent must be more than zero."),
  deposit: money("Deposit"),
  dueDay: z.coerce.number().int().min(1, "Due day is between 1 and 28.").max(28, "Due day is between 1 and 28."),
}).refine((v) => v.endDate > v.startDate, { message: "The end date must be after the start date." });

export async function createLease(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const parsed = leaseSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const v = parsed.data;
  if (!(await ownsUnit(s.userId, v.unitId)) || !(await ownsTenant(s.userId, v.tenantId))) return { error: NOT_FOUND };

  return db.transaction(async (tx) => {
    // Lock the unit so two "new lease" submits cannot both pass the vacancy check.
    await tx.execute(sql`select id from units where id = ${v.unitId} for update`);
    const busy = await tx.execute(sql`select 1 from leases where status = 'active'
      and (unit_id = ${v.unitId} or tenant_id = ${v.tenantId}) limit 1`) as unknown as unknown[];
    if (busy.length) return { error: "That unit or tenant already has an active lease." };
    await tx.insert(leases).values(v);
    return done("Lease created. Rent charges start from the lease start month.", "/properties", "/tenants", "/rent", "/dashboard");
  });
}

export async function endLease(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const lid = id.safeParse(form.get("id"));
  if (!lid.success || !(await ownsLease(s.userId, lid.data))) return { error: NOT_FOUND };
  const today = todayIST();
  await db.update(leases).set({ status: "ended", endDate: sql`least(${leases.endDate}, ${today}::date)` })
    .where(eq(leases.id, lid.data));
  return done("Lease ended. The unit is now vacant.", "/properties", "/tenants", "/rent", "/dashboard");
}

/* ------------------------------------ rent ------------------------------------ */

const paymentSchema = z.object({
  chargeId: id,
  amount: money("Amount").refine((n) => n > 0, "Amount must be more than zero."),
  method: z.enum(["upi", "bank_transfer", "cash", "cheque"], { message: "Pick how the rent was paid." }),
  reference: optional(z.string().trim().max(60)),
  paidOn: isoDate("payment date"),
});

export async function recordPayment(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const parsed = paymentSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const v = parsed.data;
  if (v.paidOn > todayIST()) return { error: "The payment date cannot be in the future." };

  return db.transaction(async (tx) => {
    // Row lock on the charge: two people recording at once cannot overpay it.
    const [c] = await tx.execute(sql`select c.id, c.amount from charges c
      join leases l on l.id = c.lease_id join units u on u.id = l.unit_id join properties p on p.id = u.property_id
      where c.id = ${v.chargeId} and p.owner_id = ${s.userId} for update of c`) as unknown as { amount: number }[];
    if (!c) return { error: NOT_FOUND };
    const [{ paid }] = await tx.execute(sql`select coalesce(sum(amount),0)::int as paid from payments where charge_id = ${v.chargeId}`) as unknown as { paid: number }[];
    const remaining = c.amount - paid;
    if (remaining <= 0) return { error: "This month is already paid in full." };
    if (v.amount > remaining) return { error: `Only ₹${remaining.toLocaleString("en-IN")} is left on this month.` };
    await tx.insert(payments).values({ ...v, reference: v.reference ?? null, recordedBy: s.userId });
    return done(v.amount === remaining ? "Payment recorded. This month is paid in full." : "Part payment recorded.", "/rent", "/dashboard", "/tenants", "/properties");
  });
}

/* -------------------------------- maintenance -------------------------------- */

const requestSchema = z.object({
  unitId: id,
  title: z.string().trim().min(3, "Describe the issue in a few words.").max(100),
  description: z.string().trim().max(1000).default(""),
  priority: z.enum(["low", "normal", "urgent"]),
  assignee: optional(z.string().trim().max(80)),
});

export async function createRequest(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const parsed = requestSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  if (!(await ownsUnit(s.userId, parsed.data.unitId))) return { error: NOT_FOUND };
  await db.insert(requests).values({ ...parsed.data, assignee: parsed.data.assignee ?? null, createdBy: s.userId });
  return done("Request logged.", "/maintenance", "/dashboard");
}

const statusSchema = z.object({
  id,
  status: z.enum(["open", "in_progress", "resolved"]),
  assignee: optional(z.string().trim().max(80)),
});

export async function updateRequest(_: FormState, form: FormData): Promise<FormState> {
  const s = await requireManager();
  const parsed = statusSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  if (!(await ownsRequest(s.userId, parsed.data.id))) return { error: NOT_FOUND };
  await db.update(requests)
    .set({ status: parsed.data.status, assignee: parsed.data.assignee ?? null, updatedAt: new Date() })
    .where(eq(requests.id, parsed.data.id));
  const label = { open: "Moved back to open.", in_progress: "Marked in progress.", resolved: "Marked resolved." }[parsed.data.status];
  return done(label, "/maintenance", "/dashboard");
}
