/**
 * Demo data. Deletes only the two demo users (everything they own cascades) and rebuilds their
 * data, so real accounts are never touched. Used by `pnpm db:seed` and the in-app "Reset demo" button.
 */
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import { inArray, sql } from "drizzle-orm";
import type { PostgresJsDatabase } from "drizzle-orm/postgres-js";
import * as s from "./schema";

const DEMO_MANAGER = "manager@demo.rentfloor.app";
const DEMO_TENANT = "tenant@demo.rentfloor.app";

const todayIST = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
const addMonths = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() + n);
  return d.toISOString().slice(0, 10);
};
const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;

type Tx = Parameters<Parameters<PostgresJsDatabase<typeof s>["transaction"]>[0]>[0];

/** One transaction, serialised by an advisory lock, so two resets at once cannot interleave. */
export function resetDemo(db: PostgresJsDatabase<typeof s>) {
  return db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(4242)`);
    return build(tx);
  });
}

async function build(db: Tx) {
  const today = todayIST();
  // Keep the two demo user rows (so other reviewers stay signed in) and rebuild everything they own.
  const hash = await bcrypt.hash(randomBytes(18).toString("base64"), 10);
  const upsertUser = async (email: string, name: string, role: "manager" | "tenant") => {
    const [u] = await db.insert(s.users).values({ email, name, passwordHash: hash, role })
      .onConflictDoUpdate({ target: s.users.email, set: { name, role } }).returning();
    return u!;
  };
  const mgr = await upsertUser(DEMO_MANAGER, "Ritika Sharma", "manager");
  const tenUser = await upsertUser(DEMO_TENANT, "Arjun Mehta", "tenant");
  await db.delete(s.properties).where(sql`${s.properties.ownerId} = ${mgr.id}`);
  await db.delete(s.tenants).where(sql`${s.tenants.ownerId} = ${mgr.id}`);

  const props = await db.insert(s.properties).values([
    { ownerId: mgr.id, name: "Lotus Residency", address: "B-14, Press Enclave Marg, Saket", city: "New Delhi" },
    { ownerId: mgr.id, name: "Palm Grove Apartments", address: "212, 12th Main Road, Indiranagar", city: "Bengaluru" },
    { ownerId: mgr.id, name: "Kesar Villas", address: "Plot 7, Sector 57, Golf Course Ext. Road", city: "Gurugram" },
  ]).returning();
  const [lotus, palm, kesar] = props as [typeof props[0], typeof props[0], typeof props[0]];

  const unitSpec: { p: string; label: string; floor: number; bedrooms: number; area: number; rent: number }[] = [];
  for (const floor of [3, 2, 1, 0]) for (const n of [1, 2, 3]) {
    unitSpec.push({ p: lotus.id, label: floor === 0 ? `G0${n}` : `${floor}0${n}`, floor, bedrooms: n === 2 ? 3 : 2, area: n === 2 ? 1450 : 1100, rent: n === 2 ? 42000 : 32000 });
  }
  for (const floor of [2, 1, 0]) for (const n of ["A", "B"]) {
    unitSpec.push({ p: palm.id, label: `${floor === 0 ? "G" : floor}${n}`, floor, bedrooms: n === "A" ? 2 : 1, area: n === "A" ? 980 : 640, rent: n === "A" ? 38000 : 26000 });
  }
  for (const n of [1, 2, 3, 4]) unitSpec.push({ p: kesar.id, label: `Villa ${n}`, floor: 0, bedrooms: 4, area: 2600, rent: 85000 });

  const us = await db.insert(s.units).values(unitSpec.map((u) => ({
    propertyId: u.p, label: u.label, floor: u.floor, bedrooms: u.bedrooms, areaSqft: u.area, marketRent: u.rent,
  }))).returning();
  const unit = (label: string, pid: string) => us.find((u) => u.label === label && u.propertyId === pid)!;

  const people: [string, string, string][] = [
    ["Arjun Mehta", DEMO_TENANT, "+91 98110 24567"],
    ["Priya Nair", "priya.nair@example.com", "+91 98450 11223"],
    ["Rohan Kapoor", "rohan.kapoor@example.com", "+91 99990 34512"],
    ["Sneha Iyer", "sneha.iyer@example.com", "+91 98864 77120"],
    ["Vikram Singh", "vikram.singh@example.com", "+91 98100 56781"],
    ["Ananya Gupta", "ananya.gupta@example.com", "+91 97170 88342"],
    ["Karan Malhotra", "karan.m@example.com", "+91 98731 90044"],
    ["Meera Krishnan", "meera.k@example.com", "+91 99860 12098"],
    ["Farhan Qureshi", "farhan.q@example.com", "+91 98112 67430"],
    ["Ishita Bose", "ishita.bose@example.com", "+91 98300 45126"],
    ["Aditya Rao", "aditya.rao@example.com", "+91 99001 23784"],
    ["Neha Joshi", "neha.joshi@example.com", "+91 98190 55601"],
    ["Siddharth Menon", "sid.menon@example.com", "+91 97400 31892"],
    ["Tanvi Desai", "tanvi.desai@example.com", "+91 98200 74419"],
  ];
  const ts = await db.insert(s.tenants).values(people.map(([name, email, phone]) => ({
    ownerId: mgr.id, name, email, phone, userId: email === DEMO_TENANT ? tenUser.id : null,
  }))).returning();
  const t = (name: string) => ts.find((x) => x.name === name)!;

  // [tenant, unit, property, months since start, lease length in months, rent, due day]
  const plan: [string, string, string, number, number, number, number][] = [
    ["Arjun Mehta", "202", lotus.id, 9, 11, 42000, 5],
    ["Priya Nair", "301", lotus.id, 14, 22, 32000, 5],
    ["Rohan Kapoor", "302", lotus.id, 10, 11, 43000, 5],
    ["Sneha Iyer", "201", lotus.id, 5, 11, 32000, 7],
    ["Vikram Singh", "102", lotus.id, 11, 12, 41000, 5],
    ["Ananya Gupta", "101", lotus.id, 3, 11, 33000, 28],
    ["Karan Malhotra", "G01", lotus.id, 20, 23, 30000, 10],
    ["Meera Krishnan", "2A", palm.id, 7, 11, 38000, 5],
    ["Farhan Qureshi", "1A", palm.id, 12, 13, 37000, 5],
    ["Ishita Bose", "1B", palm.id, 4, 11, 26000, 5],
    ["Aditya Rao", "GA", palm.id, 6, 11, 36500, 28],
    ["Neha Joshi", "Villa 1", kesar.id, 16, 24, 85000, 1],
    ["Siddharth Menon", "Villa 3", kesar.id, 8, 11, 82000, 5],
  ];
  const ls = await db.insert(s.leases).values(plan.map(([name, label, pid, ago, len, rent, due]) => {
    const start = addMonths(monthStart(today), -ago);
    return {
      tenantId: t(name).id, unitId: unit(label, pid).id, startDate: start, endDate: addDays(addMonths(start, len), -1),
      monthlyRent: rent, deposit: rent * 2, dueDay: due,
    };
  })).returning();

  // Same generator the app uses, so seed and app agree on charges.
  await db.execute(sql`
    insert into charges (lease_id, period, amount, due_date)
    select l.id, to_char(m, 'YYYY-MM'), l.monthly_rent, greatest((m + (least(l.due_day, 28) - 1) * interval '1 day')::date, l.start_date)
    from leases l cross join lateral generate_series(date_trunc('month', l.start_date::timestamp),
      least(date_trunc('month', ${today}::date::timestamp), date_trunc('month', l.end_date::timestamp)), interval '1 month') m
    where l.id in (${sql.join(ls.map((l) => sql`${l.id}`), sql`, `)})
    on conflict do nothing`);

  const cs = await db.select().from(s.charges).where(inArray(s.charges.leaseId, ls.map((l) => l.id)));
  const leaseOf = (id: string) => ls.find((l) => l.id === id)!;
  const tenantName = (leaseId: string) => ts.find((x) => x.id === leaseOf(leaseId).tenantId)!.name;
  const period = today.slice(0, 7);
  const lastPeriod = addMonths(monthStart(today), -1).slice(0, 7);
  const methods = ["upi", "upi", "bank_transfer", "upi", "cheque", "cash"] as const;

  const pays: (typeof s.payments.$inferInsert)[] = [];
  cs.forEach((c, i) => {
    const who = tenantName(c.leaseId);
    if (c.dueDate >= today && c.period === period) return; // not yet due
    if (who === "Rohan Kapoor" && (c.period === period || c.period === lastPeriod)) return; // two months behind
    if (who === "Ishita Bose" && c.period === period) return; // late this month
    if (who === "Arjun Mehta" && c.period === period) return; // demo tenant has rent to pay
    if (who === "Farhan Qureshi" && c.period === period) {
      pays.push({ chargeId: c.id, amount: 20000, method: "upi", reference: "UPI 4471", paidOn: addDays(c.dueDate, 2), recordedBy: mgr.id });
      return; // part paid
    }
    const late = i % 7 === 0 ? 4 : -(i % 3);
    pays.push({
      chargeId: c.id, amount: c.amount, method: methods[i % methods.length]!,
      reference: i % 3 === 0 ? `UTR${(900000 + i * 7919) % 999999}` : null,
      paidOn: addDays(c.dueDate, late) > today ? today : addDays(c.dueDate, late), recordedBy: mgr.id,
    });
  });
  for (let i = 0; i < pays.length; i += 100) await db.insert(s.payments).values(pays.slice(i, i + 100));

  const ago = (d: number) => new Date(Date.now() - d * 86_400_000);
  await db.insert(s.requests).values([
    { unitId: unit("202", lotus.id).id, createdBy: tenUser.id, title: "Kitchen sink is leaking", description: "Water drips from the pipe under the sink. I have put a bucket for now.", priority: "normal", status: "in_progress", assignee: "Ramesh (plumber)", createdAt: ago(3), updatedAt: ago(1) },
    { unitId: unit("302", lotus.id).id, createdBy: mgr.id, title: "No hot water in master bathroom", description: "Geyser trips the MCB when switched on.", priority: "urgent", status: "open", createdAt: ago(1), updatedAt: ago(1) },
    { unitId: unit("2A", palm.id).id, createdBy: mgr.id, title: "AC not cooling in bedroom", description: "Tenant reports the split AC runs but blows warm air. Likely gas refill.", priority: "normal", status: "open", createdAt: ago(2), updatedAt: ago(2) },
    { unitId: unit("Villa 1", kesar.id).id, createdBy: mgr.id, title: "Garden sprinkler timer reset", description: "", priority: "low", status: "open", createdAt: ago(6), updatedAt: ago(6) },
    { unitId: unit("102", lotus.id).id, createdBy: mgr.id, title: "Main door lock jammed", description: "Key turns halfway. Tenant is using the back door.", priority: "urgent", status: "in_progress", assignee: "Suresh Locksmith", createdAt: ago(1), updatedAt: ago(0) },
    { unitId: unit("1B", palm.id).id, createdBy: mgr.id, title: "Repaint living room wall", description: "Seepage marks after the monsoon.", priority: "low", status: "resolved", assignee: "Shree Painters", createdAt: ago(40), updatedAt: ago(30) },
    { unitId: unit("202", lotus.id).id, createdBy: tenUser.id, title: "Balcony light not working", description: "", priority: "low", status: "resolved", assignee: "Building electrician", createdAt: ago(25), updatedAt: ago(22) },
    { unitId: unit("Villa 3", kesar.id).id, createdBy: mgr.id, title: "Water purifier service due", description: "Annual RO service.", priority: "low", status: "resolved", assignee: "Aquaguard", createdAt: ago(15), updatedAt: ago(12) },
  ]);

  return { properties: props.length, units: us.length, tenants: ts.length, leases: ls.length, charges: cs.length, payments: pays.length };
}
