import "server-only";
import { sql, type SQL } from "drizzle-orm";
import { cache } from "react";
import { db } from "@/db";
import { todayIST } from "./utils";

async function rows<T>(q: SQL): Promise<T[]> {
  return (await db.execute(q)) as unknown as T[];
}

export type ChargeStatus = "paid" | "partial" | "due" | "overdue";
export type UnitState = "vacant" | "paid" | "due" | "overdue";

/**
 * Creates the monthly rent charge for every active lease, from the lease start up to the current
 * month (capped at the lease end). Safe to call on every page load: the (lease_id, period) unique
 * index turns repeats into no-ops.
 */
export function ensureCharges(scope: { ownerId: string } | { tenantUserId: string }) {
  return "ownerId" in scope ? ensureFor("owner", scope.ownerId) : ensureFor("tenant", scope.tenantUserId);
}

// React cache: runs at most once per request even when several queries on a page ask for it.
const ensureFor = cache(async (kind: "owner" | "tenant", id: string) => {
  const today = todayIST();
  const where = kind === "owner" ? sql`p.owner_id = ${id}` : sql`t.user_id = ${id}`;
  await db.execute(sql`
    insert into charges (lease_id, period, amount, due_date)
    select l.id, to_char(m, 'YYYY-MM'), l.monthly_rent,
           greatest((m + (least(l.due_day, 28) - 1) * interval '1 day')::date, l.start_date)
    from leases l
    join units u on u.id = l.unit_id
    join properties p on p.id = u.property_id
    join tenants t on t.id = l.tenant_id
    cross join lateral generate_series(
      date_trunc('month', l.start_date::timestamp),
      least(date_trunc('month', ${today}::date::timestamp), date_trunc('month', l.end_date::timestamp)),
      interval '1 month') m
    where l.status = 'active' and ${where}
    on conflict (lease_id, period) do nothing`);
});

// paid amount per charge, joined in as `pd`
const PAID = sql`left join (select charge_id, sum(amount)::int as paid from payments group by charge_id) pd on pd.charge_id = c.id`;
const STATUS = (today: string) => sql`case
  when coalesce(pd.paid, 0) >= c.amount then 'paid'
  when c.due_date < ${today}::date then 'overdue'
  when coalesce(pd.paid, 0) > 0 then 'partial'
  else 'due' end`;

/* ---------------------------------- manager ---------------------------------- */

export async function getDashboard(ownerId: string) {
  await ensureCharges({ ownerId });
  const today = todayIST();
  const period = today.slice(0, 7);

  const [kpi] = await rows<{
    units: number; occupied: number; expected: number; collected: number;
    overdue_amount: number; overdue_count: number; open_requests: number; urgent_requests: number;
  }>(sql`
    with u as (select u.id from units u join properties p on p.id = u.property_id where p.owner_id = ${ownerId}),
    al as (select l.* from leases l where l.status = 'active' and l.unit_id in (select id from u)),
    ch as (select c.*, coalesce(pd.paid, 0) as paid from charges c ${PAID} where c.lease_id in (select l.id from leases l where l.unit_id in (select id from u)))
    select
      (select count(*)::int from u) as units,
      (select count(distinct unit_id)::int from al) as occupied,
      (select coalesce(sum(amount), 0)::int from ch where period = ${period}) as expected,
      (select coalesce(sum(least(paid, amount)), 0)::int from ch where period = ${period}) as collected,
      (select coalesce(sum(amount - paid), 0)::int from ch where paid < amount and due_date < ${today}::date) as overdue_amount,
      (select count(*)::int from ch where paid < amount and due_date < ${today}::date) as overdue_count,
      (select count(*)::int from maintenance_requests r where r.unit_id in (select id from u) and r.status <> 'resolved') as open_requests,
      (select count(*)::int from maintenance_requests r where r.unit_id in (select id from u) and r.status <> 'resolved' and r.priority = 'urgent') as urgent_requests`);

  const series = await rows<{ period: string; expected: number; collected: number }>(sql`
    select c.period, sum(c.amount)::int as expected, sum(least(coalesce(pd.paid, 0), c.amount))::int as collected
    from charges c ${PAID}
    join leases l on l.id = c.lease_id join units u on u.id = l.unit_id join properties p on p.id = u.property_id
    where p.owner_id = ${ownerId} and c.period > to_char(${today}::date - interval '6 months', 'YYYY-MM')
    group by c.period order by c.period`);

  const overdue = await rows<{
    charge_id: string; period: string; amount: number; paid: number; due_date: string;
    tenant_name: string; tenant_id: string; unit_label: string; property_name: string;
  }>(sql`
    select c.id as charge_id, c.period, c.amount, coalesce(pd.paid, 0)::int as paid, c.due_date::text,
      t.name as tenant_name, t.id as tenant_id, u.label as unit_label, p.name as property_name
    from charges c ${PAID}
    join leases l on l.id = c.lease_id join tenants t on t.id = l.tenant_id
    join units u on u.id = l.unit_id join properties p on p.id = u.property_id
    where p.owner_id = ${ownerId} and coalesce(pd.paid, 0) < c.amount and c.due_date < ${today}::date
    order by c.due_date asc limit 8`);

  const expiring = await rows<{
    lease_id: string; end_date: string; tenant_name: string; tenant_id: string; unit_label: string; property_name: string; property_id: string;
  }>(sql`
    select l.id as lease_id, l.end_date::text, t.name as tenant_name, t.id as tenant_id,
      u.label as unit_label, p.name as property_name, p.id as property_id
    from leases l join tenants t on t.id = l.tenant_id join units u on u.id = l.unit_id join properties p on p.id = u.property_id
    where p.owner_id = ${ownerId} and l.status = 'active' and l.end_date <= ${today}::date + 60
    order by l.end_date asc limit 6`);

  const requests = await listRequests(ownerId, { open: true, limit: 5 });

  return { kpi: kpi!, series, overdue, expiring, requests, today, period };
}

export type PropertyCard = {
  id: string; name: string; address: string; city: string;
  units: { id: string; label: string; floor: number; bedrooms: number; state: UnitState; tenant_name: string | null }[];
  rent_roll: number;
};

/** Properties with each unit's current state, for the stacking plan. */
export async function listProperties(ownerId: string, propertyId?: string): Promise<PropertyCard[]> {
  await ensureCharges({ ownerId });
  const today = todayIST();
  const props = await rows<{ id: string; name: string; address: string; city: string }>(sql`
    select id, name, address, city from properties
    where owner_id = ${ownerId} ${propertyId ? sql`and id = ${propertyId}` : sql``}
    order by created_at asc`);
  if (!props.length) return [];
  const unitRows = await rows<{
    id: string; property_id: string; label: string; floor: number; bedrooms: number;
    tenant_name: string | null; monthly_rent: number | null; has_lease: boolean; overdue: boolean; unpaid_current: boolean;
  }>(sql`
    select u.id, u.property_id, u.label, u.floor, u.bedrooms,
      t.name as tenant_name, l.monthly_rent, (l.id is not null) as has_lease,
      exists (select 1 from charges c ${PAID} where c.lease_id = l.id and coalesce(pd.paid,0) < c.amount and c.due_date < ${today}::date) as overdue,
      exists (select 1 from charges c ${PAID} where c.lease_id = l.id and coalesce(pd.paid,0) < c.amount) as unpaid_current
    from units u
    join properties p on p.id = u.property_id
    left join leases l on l.unit_id = u.id and l.status = 'active'
    left join tenants t on t.id = l.tenant_id
    where p.owner_id = ${ownerId} ${propertyId ? sql`and p.id = ${propertyId}` : sql``}
    order by u.floor desc, u.label asc`);
  return props.map((p) => {
    const us = unitRows.filter((u) => u.property_id === p.id);
    return {
      ...p,
      rent_roll: us.reduce((s, u) => s + (u.monthly_rent ?? 0), 0),
      units: us.map((u) => ({
        id: u.id, label: u.label, floor: u.floor, bedrooms: u.bedrooms, tenant_name: u.tenant_name,
        state: !u.has_lease ? "vacant" : u.overdue ? "overdue" : u.unpaid_current ? "due" : "paid",
      })),
    };
  });
}

export async function getPropertyUnits(ownerId: string, propertyId: string) {
  const today = todayIST();
  return rows<{
    id: string; label: string; floor: number; bedrooms: number; area_sqft: number | null; market_rent: number;
    lease_id: string | null; tenant_id: string | null; tenant_name: string | null; monthly_rent: number | null;
    end_date: string | null; balance: number; open_requests: number;
  }>(sql`
    select u.id, u.label, u.floor, u.bedrooms, u.area_sqft, u.market_rent,
      l.id as lease_id, t.id as tenant_id, t.name as tenant_name, l.monthly_rent, l.end_date::text,
      coalesce((select sum(c.amount - coalesce(pd.paid,0))::int from charges c ${PAID}
        where c.lease_id = l.id and coalesce(pd.paid,0) < c.amount and c.due_date <= ${today}::date), 0) as balance,
      (select count(*)::int from maintenance_requests r where r.unit_id = u.id and r.status <> 'resolved') as open_requests
    from units u join properties p on p.id = u.property_id
    left join leases l on l.unit_id = u.id and l.status = 'active'
    left join tenants t on t.id = l.tenant_id
    where p.owner_id = ${ownerId} and p.id = ${propertyId}
    order by u.floor desc, u.label asc`);
}

export async function listTenants(ownerId: string) {
  await ensureCharges({ ownerId });
  const today = todayIST();
  return rows<{
    id: string; name: string; email: string; phone: string | null; has_login: boolean;
    lease_id: string | null; unit_label: string | null; property_name: string | null; property_id: string | null;
    monthly_rent: number | null; start_date: string | null; end_date: string | null; balance: number;
  }>(sql`
    select t.id, t.name, t.email, t.phone, (t.user_id is not null) as has_login,
      l.id as lease_id, u.label as unit_label, p.name as property_name, p.id as property_id,
      l.monthly_rent, l.start_date::text, l.end_date::text,
      coalesce((select sum(c.amount - coalesce(pd.paid,0))::int from charges c ${PAID}
        join leases l2 on l2.id = c.lease_id
        where l2.tenant_id = t.id and coalesce(pd.paid,0) < c.amount and c.due_date <= ${today}::date), 0) as balance
    from tenants t
    left join leases l on l.tenant_id = t.id and l.status = 'active'
    left join units u on u.id = l.unit_id
    left join properties p on p.id = u.property_id
    where t.owner_id = ${ownerId}
    order by t.name asc`);
}

export type LedgerRow = {
  id: string; period: string; amount: number; paid: number; due_date: string; status: ChargeStatus;
  tenant_name: string; tenant_id: string; unit_label: string; property_name: string; last_paid_on: string | null;
};

export async function listCharges(ownerId: string, f: { status?: string; period?: string; tenantId?: string } = {}) {
  await ensureCharges({ ownerId });
  const today = todayIST();
  const status = STATUS(today);
  return rows<LedgerRow>(sql`
    select * from (
      select c.id, c.period, c.amount, coalesce(pd.paid, 0)::int as paid, c.due_date::text, ${status} as status,
        t.name as tenant_name, t.id as tenant_id, u.label as unit_label, p.name as property_name,
        (select max(paid_on)::text from payments where charge_id = c.id) as last_paid_on
      from charges c ${PAID}
      join leases l on l.id = c.lease_id join tenants t on t.id = l.tenant_id
      join units u on u.id = l.unit_id join properties p on p.id = u.property_id
      where p.owner_id = ${ownerId}
        ${f.period ? sql`and c.period = ${f.period}` : sql``}
        ${f.tenantId ? sql`and t.id = ${f.tenantId}` : sql``}
    ) x
    ${f.status === "unpaid" ? sql`where status <> 'paid'` : f.status ? sql`where status = ${f.status}` : sql``}
    order by period desc, (status = 'overdue') desc, property_name, unit_label`);
}

export async function listPeriods(ownerId: string) {
  return rows<{ period: string }>(sql`
    select distinct c.period from charges c join leases l on l.id = c.lease_id join units u on u.id = l.unit_id
    join properties p on p.id = u.property_id where p.owner_id = ${ownerId} order by c.period desc limit 18`);
}

export type RequestRow = {
  id: string; title: string; description: string; priority: "low" | "normal" | "urgent";
  status: "open" | "in_progress" | "resolved"; assignee: string | null; created_at: string; updated_at: string;
  unit_label: string; property_name: string; reporter: string | null;
};

export async function listRequests(ownerId: string, f: { open?: boolean; status?: string; limit?: number } = {}) {
  return rows<RequestRow>(sql`
    select r.id, r.title, r.description, r.priority, r.status, r.assignee, r.created_at::text, r.updated_at::text,
      u.label as unit_label, p.name as property_name, cu.name as reporter
    from maintenance_requests r join units u on u.id = r.unit_id join properties p on p.id = u.property_id
    left join users cu on cu.id = r.created_by
    where p.owner_id = ${ownerId}
      ${f.open ? sql`and r.status <> 'resolved'` : sql``}
      ${f.status ? sql`and r.status = ${f.status}` : sql``}
    order by (r.status = 'resolved'), (r.priority = 'urgent') desc, r.created_at desc
    ${f.limit ? sql`limit ${f.limit}` : sql``}`);
}

/** Options for the forms: all units (with occupancy) and tenants without an active lease. */
export async function getFormOptions(ownerId: string) {
  const unitsOpt = await rows<{ id: string; label: string; property_name: string; market_rent: number; occupied: boolean }>(sql`
    select u.id, u.label, p.name as property_name, u.market_rent,
      exists (select 1 from leases l where l.unit_id = u.id and l.status = 'active') as occupied
    from units u join properties p on p.id = u.property_id where p.owner_id = ${ownerId}
    order by p.name, u.label`);
  const tenantsOpt = await rows<{ id: string; name: string }>(sql`
    select t.id, t.name from tenants t where t.owner_id = ${ownerId}
      and not exists (select 1 from leases l where l.tenant_id = t.id and l.status = 'active')
    order by t.name`);
  return { units: unitsOpt, freeTenants: tenantsOpt };
}

/* ---------------------------------- tenant ---------------------------------- */

export async function getTenantHome(userId: string) {
  await ensureCharges({ tenantUserId: userId });
  const today = todayIST();
  const [lease] = await rows<{
    lease_id: string; unit_id: string; unit_label: string; bedrooms: number; property_name: string; address: string; city: string;
    start_date: string; end_date: string; monthly_rent: number; deposit: number; due_day: number;
    manager_name: string; manager_email: string; tenant_name: string;
  }>(sql`
    select l.id as lease_id, u.id as unit_id, u.label as unit_label, u.bedrooms, p.name as property_name, p.address, p.city,
      l.start_date::text, l.end_date::text, l.monthly_rent, l.deposit, l.due_day,
      m.name as manager_name, m.email as manager_email, t.name as tenant_name
    from tenants t join leases l on l.tenant_id = t.id and l.status = 'active'
    join units u on u.id = l.unit_id join properties p on p.id = u.property_id join users m on m.id = p.owner_id
    where t.user_id = ${userId} order by l.start_date desc limit 1`);
  const charges = await rows<LedgerRow>(sql`
    select c.id, c.period, c.amount, coalesce(pd.paid, 0)::int as paid, c.due_date::text, ${STATUS(today)} as status,
      t.name as tenant_name, t.id as tenant_id, u.label as unit_label, p.name as property_name,
      (select max(paid_on)::text from payments where charge_id = c.id) as last_paid_on
    from charges c ${PAID}
    join leases l on l.id = c.lease_id join tenants t on t.id = l.tenant_id
    join units u on u.id = l.unit_id join properties p on p.id = u.property_id
    where t.user_id = ${userId}
    order by c.period desc limit 24`);
  const requests = await rows<RequestRow>(sql`
    select r.id, r.title, r.description, r.priority, r.status, r.assignee, r.created_at::text, r.updated_at::text,
      u.label as unit_label, p.name as property_name, cu.name as reporter
    from maintenance_requests r join units u on u.id = r.unit_id join properties p on p.id = u.property_id
    left join users cu on cu.id = r.created_by
    where u.id in (select l.unit_id from leases l join tenants t on t.id = l.tenant_id where t.user_id = ${userId} and l.status = 'active')
    order by (r.status = 'resolved'), r.created_at desc`);
  return { lease: lease ?? null, charges, requests, today };
}
