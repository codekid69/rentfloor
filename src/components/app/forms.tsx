"use client";
import { Pencil, Plus } from "lucide-react";
import { useState } from "react";
import {
  createLease, createRequest, deleteProperty, deleteTenant, deleteUnit, endLease,
  recordPayment, saveProperty, saveTenant, saveUnit, updateRequest,
} from "@/app/actions/manage";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { fmtPeriod, inr, todayIST } from "@/lib/utils";

/* ------------------------------- properties ------------------------------- */

type Prop = { id: string; name: string; address: string; city: string };

export function PropertyDialog({ property, trigger }: { property?: Prop; trigger?: React.ReactNode }) {
  return (
    <ActionDialog
      title={property ? "Edit property" : "Add a property"}
      description={property ? undefined : "Add the building first. You can add its units next."}
      action={saveProperty}
      submitLabel={property ? "Save property" : "Add property"}
      trigger={trigger ?? <Button><Plus />Add property</Button>}
    >
      {property && <input type="hidden" name="id" value={property.id} />}
      <Field label="Name"><Input name="name" required maxLength={80} defaultValue={property?.name} placeholder="Lotus Residency" autoComplete="off" /></Field>
      <Field label="Street address"><Input name="address" required maxLength={200} defaultValue={property?.address} placeholder="B-14, Press Enclave Marg, Saket" /></Field>
      <Field label="City"><Input name="city" required maxLength={60} defaultValue={property?.city} placeholder="New Delhi" /></Field>
    </ActionDialog>
  );
}

export function DeletePropertyDialog({ id, name }: { id: string; name: string }) {
  return (
    <ActionDialog title={`Delete ${name}?`} description="This removes the property, its units and their rent history. It cannot be undone."
      action={deleteProperty} submitLabel="Delete property" submitVariant="danger" redirectTo="/properties"
      trigger={<Button variant="ghost" className="text-brick hover:bg-brick-soft hover:text-brick">Delete</Button>}>
      <input type="hidden" name="id" value={id} />
    </ActionDialog>
  );
}

/* ---------------------------------- units ---------------------------------- */

type UnitT = { id: string; label: string; floor: number; bedrooms: number; area_sqft: number | null; market_rent: number };

export function UnitDialog({ propertyId, unit }: { propertyId: string; unit?: UnitT }) {
  return (
    <ActionDialog
      title={unit ? `Edit unit ${unit.label}` : "Add a unit"}
      action={saveUnit}
      submitLabel={unit ? "Save unit" : "Add unit"}
      trigger={unit
        ? <Button variant="ghost" size="sm" aria-label={`Edit unit ${unit.label}`}><Pencil /></Button>
        : <Button variant="secondary"><Plus />Add unit</Button>}
    >
      <input type="hidden" name="propertyId" value={propertyId} />
      {unit && <input type="hidden" name="id" value={unit.id} />}
      <div className="grid grid-cols-2 gap-3">
        <Field label="Unit number"><Input name="label" required maxLength={20} defaultValue={unit?.label} placeholder="304" /></Field>
        <Field label="Floor" hint="0 is ground floor"><Input name="floor" type="number" inputMode="numeric" required defaultValue={unit?.floor ?? 0} min={-2} max={80} /></Field>
        <Field label="Bedrooms"><Input name="bedrooms" type="number" inputMode="numeric" required defaultValue={unit?.bedrooms ?? 2} min={0} max={10} /></Field>
        <Field label="Area (sq ft)"><Input name="areaSqft" type="number" inputMode="numeric" defaultValue={unit?.area_sqft ?? ""} placeholder="1100" /></Field>
      </div>
      <Field label="Asking rent per month (₹)"><Input name="marketRent" type="number" inputMode="numeric" required defaultValue={unit?.market_rent} placeholder="32000" min={0} max={10000000} /></Field>
    </ActionDialog>
  );
}

export function DeleteUnitDialog({ id, label }: { id: string; label: string }) {
  return (
    <ActionDialog title={`Delete unit ${label}?`} description="Its rent history and repair requests go with it. This cannot be undone."
      action={deleteUnit} submitLabel="Delete unit" submitVariant="danger"
      trigger={<Button variant="ghost" size="sm" className="text-brick hover:bg-brick-soft hover:text-brick">Delete</Button>}>
      <input type="hidden" name="id" value={id} />
    </ActionDialog>
  );
}

/* --------------------------------- tenants --------------------------------- */

type TenantT = { id: string; name: string; email: string; phone: string | null };

export function TenantDialog({ tenant }: { tenant?: TenantT }) {
  return (
    <ActionDialog
      title={tenant ? `Edit ${tenant.name}` : "Add a tenant"}
      description={tenant ? undefined : "The tenant can sign up with this email to see their rent and raise repair requests."}
      action={saveTenant}
      submitLabel={tenant ? "Save tenant" : "Add tenant"}
      trigger={tenant
        ? <Button variant="ghost" size="sm" aria-label={`Edit ${tenant.name}`}><Pencil /></Button>
        : <Button><Plus />Add tenant</Button>}
    >
      {tenant && <input type="hidden" name="id" value={tenant.id} />}
      <Field label="Full name"><Input name="name" required maxLength={80} defaultValue={tenant?.name} autoComplete="off" /></Field>
      <Field label="Email"><Input name="email" type="email" required defaultValue={tenant?.email} autoComplete="off" spellCheck={false} /></Field>
      <Field label="Phone"><Input name="phone" type="tel" inputMode="tel" defaultValue={tenant?.phone ?? ""} placeholder="+91 98110 24567" /></Field>
    </ActionDialog>
  );
}

export function DeleteTenantDialog({ id, name }: { id: string; name: string }) {
  return (
    <ActionDialog title={`Remove ${name}?`} description="Their past leases and payments are deleted too. This cannot be undone."
      action={deleteTenant} submitLabel="Remove tenant" submitVariant="danger"
      trigger={<Button variant="ghost" size="sm" className="text-brick hover:bg-brick-soft hover:text-brick">Remove</Button>}>
      <input type="hidden" name="id" value={id} />
    </ActionDialog>
  );
}

/* ---------------------------------- leases ---------------------------------- */

type UnitOpt = { id: string; label: string; property_name: string; market_rent: number; occupied: boolean };

export function LeaseDialog({ units, tenants, unitId, tenantId, trigger }: {
  units: UnitOpt[]; tenants: { id: string; name: string }[]; unitId?: string; tenantId?: string; trigger?: React.ReactNode;
}) {
  const vacant = units.filter((u) => !u.occupied);
  const [unit, setUnit] = useState(unitId ?? "");
  const [rent, setRent] = useState<string>(String(vacant.find((u) => u.id === unitId)?.market_rent ?? ""));
  const today = todayIST();
  const nextYear = (() => { const d = new Date(`${today}T00:00:00Z`); d.setUTCMonth(d.getUTCMonth() + 11); d.setUTCDate(d.getUTCDate() - 1); return d.toISOString().slice(0, 10); })();
  const blocked = !vacant.length ? "Every unit is let. Add a unit or end a lease first." : !tenants.length ? "Every tenant already has a lease. Add a tenant first." : null;

  return (
    <ActionDialog wide title="New lease" description="Rent is charged monthly from the start month until the lease ends."
      action={createLease} submitLabel="Create lease" trigger={trigger ?? <Button variant="secondary"><Plus />New lease</Button>}>
      {blocked ? <p className="rounded-lg bg-amber-soft px-3 py-2 text-sm text-amber-ink">{blocked}</p> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Unit">
          <Select name="unitId" required value={unit} onChange={(e) => {
            setUnit(e.target.value);
            const u = vacant.find((x) => x.id === e.target.value);
            if (u) setRent(String(u.market_rent));
          }}>
            <option value="" disabled>Pick a vacant unit</option>
            {vacant.map((u) => <option key={u.id} value={u.id}>{u.label}, {u.property_name}</option>)}
          </Select>
        </Field>
        <Field label="Tenant">
          <Select name="tenantId" required defaultValue={tenantId ?? ""}>
            <option value="" disabled>Pick a tenant</option>
            {tenants.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
          </Select>
        </Field>
        <Field label="Start date"><Input name="startDate" type="date" required defaultValue={today} /></Field>
        <Field label="End date"><Input name="endDate" type="date" required defaultValue={nextYear} /></Field>
        <Field label="Monthly rent (₹)"><Input name="monthlyRent" type="number" inputMode="numeric" required min={1} max={10000000} value={rent} onChange={(e) => setRent(e.target.value)} /></Field>
        <Field label="Security deposit (₹)"><Input name="deposit" type="number" inputMode="numeric" required min={0} defaultValue={rent ? Math.min(Number(rent) * 2, 10_000_000) : ""} max={10000000} key={rent} /></Field>
        <Field label="Rent due on day" hint="Day of the month, 1 to 28"><Input name="dueDay" type="number" inputMode="numeric" required min={1} max={28} defaultValue={5} /></Field>
      </div>
    </ActionDialog>
  );
}

export function EndLeaseDialog({ id, who }: { id: string; who: string }) {
  return (
    <ActionDialog title="End this lease?" description={`${who}'s lease ends today and the unit becomes vacant. Unpaid rent stays on record.`}
      action={endLease} submitLabel="End lease" submitVariant="danger"
      trigger={<Button variant="ghost" size="sm">End lease</Button>}>
      <input type="hidden" name="id" value={id} />
    </ActionDialog>
  );
}

/* ----------------------------------- rent ----------------------------------- */

export function PaymentDialog({ charge, trigger }: {
  charge: { id: string; period: string; amount: number; paid: number; tenant_name: string; unit_label: string; property_name: string };
  trigger?: React.ReactNode;
}) {
  const remaining = charge.amount - charge.paid;
  return (
    <ActionDialog title="Record payment" action={recordPayment} submitLabel="Record payment"
      description={`${charge.tenant_name}, ${charge.property_name} ${charge.unit_label}, rent for ${fmtPeriod(charge.period)}. ${inr(remaining)} left to pay.`}
      trigger={trigger ?? <Button size="sm" variant="secondary">Record payment</Button>}>
      <input type="hidden" name="chargeId" value={charge.id} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="Amount (₹)"><Input name="amount" type="number" inputMode="numeric" required min={1} max={remaining} defaultValue={remaining} /></Field>
        <Field label="Paid on"><Input name="paidOn" type="date" required defaultValue={todayIST()} max={todayIST()} /></Field>
      </div>
      <Field label="Method">
        <Select name="method" required defaultValue="upi">
          <option value="upi">UPI</option>
          <option value="bank_transfer">Bank transfer</option>
          <option value="cash">Cash</option>
          <option value="cheque">Cheque</option>
        </Select>
      </Field>
      <Field label="Reference" hint="UTR, UPI ref or cheque number. Optional."><Input name="reference" autoComplete="off" spellCheck={false} /></Field>
    </ActionDialog>
  );
}

/* -------------------------------- maintenance -------------------------------- */

export function RequestDialog({ units }: { units: UnitOpt[] }) {
  return (
    <ActionDialog title="Log a repair" action={createRequest} submitLabel="Log repair" trigger={<Button><Plus />Log repair</Button>}>
      {!units.length && <p className="rounded-lg bg-amber-soft px-3 py-2 text-sm text-amber-ink">Add a property and its units first, then log repairs against a unit.</p>}
      <Field label="Unit">
        <Select name="unitId" required defaultValue="">
          <option value="" disabled>Pick a unit</option>
          {units.map((u) => <option key={u.id} value={u.id}>{u.label}, {u.property_name}</option>)}
        </Select>
      </Field>
      <Field label="What needs fixing"><Input name="title" required placeholder="Bathroom tap is leaking" /></Field>
      <Field label="Details"><Textarea name="description" placeholder="Where it is, since when, anything the technician should know" /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Priority">
          <Select name="priority" defaultValue="normal">
            <option value="low">Low</option><option value="normal">Normal</option><option value="urgent">Urgent</option>
          </Select>
        </Field>
        <Field label="Assigned to"><Input name="assignee" placeholder="Optional" /></Field>
      </div>
    </ActionDialog>
  );
}

export function UpdateRequestDialog({ r }: { r: { id: string; title: string; status: "open" | "in_progress" | "resolved"; assignee: string | null } }) {
  return (
    <ActionDialog title="Update repair" description={r.title} action={updateRequest} submitLabel="Save"
      trigger={<Button variant="secondary" size="sm">Update</Button>}>
      <input type="hidden" name="id" value={r.id} />
      <Field label="Status">
        <Select name="status" defaultValue={r.status}>
          <option value="open">Open</option><option value="in_progress">In progress</option><option value="resolved">Resolved</option>
        </Select>
      </Field>
      <Field label="Assigned to"><Input name="assignee" defaultValue={r.assignee ?? ""} placeholder="Plumber, electrician, vendor" /></Field>
    </ActionDialog>
  );
}
