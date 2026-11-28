import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";

export type FormState = { ok?: boolean; error?: string; message?: string };

async function one(q: ReturnType<typeof sql>) {
  const r = (await db.execute(q)) as unknown as unknown[];
  return r.length > 0;
}

/* Each check answers "does this row belong to this manager?" so an id from another account
   fails the same way as an id that does not exist (no existence oracle). */
export const ownsProperty = (ownerId: string, id: string) =>
  one(sql`select 1 from properties where id = ${id} and owner_id = ${ownerId}`);
export const ownsUnit = (ownerId: string, id: string) =>
  one(sql`select 1 from units u join properties p on p.id = u.property_id where u.id = ${id} and p.owner_id = ${ownerId}`);
export const ownsTenant = (ownerId: string, id: string) =>
  one(sql`select 1 from tenants where id = ${id} and owner_id = ${ownerId}`);
export const ownsLease = (ownerId: string, id: string) =>
  one(sql`select 1 from leases l join units u on u.id = l.unit_id join properties p on p.id = u.property_id where l.id = ${id} and p.owner_id = ${ownerId}`);
export const ownsRequest = (ownerId: string, id: string) =>
  one(sql`select 1 from maintenance_requests r join units u on u.id = r.unit_id join properties p on p.id = u.property_id where r.id = ${id} and p.owner_id = ${ownerId}`);

export const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const NOT_FOUND = "That record no longer exists. Refresh the page and try again.";

export function firstIssue(e: { issues: { message: string }[] }) {
  return e.issues[0]?.message ?? "Check the form and try again.";
}
