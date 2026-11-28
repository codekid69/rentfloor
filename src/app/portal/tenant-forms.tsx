"use client";
import { Plus } from "lucide-react";
import { payCharge, raiseRequest } from "@/app/actions/tenant";
import { ActionDialog } from "@/components/ui/action-dialog";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { fmtPeriod, inr } from "@/lib/utils";

export function PayDialog({ charge, big }: { charge: { id: string; period: string; amount: number; paid: number }; big?: boolean }) {
  const remaining = charge.amount - charge.paid;
  return (
    <ActionDialog title={`Pay ${inr(remaining)}`} action={payCharge} submitLabel={`Pay ${inr(remaining)}`} submitVariant="brass"
      description={`Rent for ${fmtPeriod(charge.period)}. This is a demo checkout, so no money moves. The payment is recorded and your manager sees it straight away.`}
      trigger={big ? <Button variant="brass" className="h-11 px-5 text-[15px]">Pay {inr(remaining)}</Button> : <Button size="sm" variant="secondary">Pay</Button>}>
      <input type="hidden" name="chargeId" value={charge.id} />
      <div className="rounded-lg border border-line bg-canvas p-3 text-sm">
        <div className="flex justify-between"><span className="text-ink-2">Rent</span><span className="num">{inr(charge.amount)}</span></div>
        {charge.paid > 0 && <div className="mt-1 flex justify-between"><span className="text-ink-2">Already paid</span><span className="num">−{inr(charge.paid)}</span></div>}
        <div className="mt-2 flex justify-between border-t border-line pt-2 font-semibold"><span>To pay now</span><span className="num">{inr(remaining)}</span></div>
      </div>
    </ActionDialog>
  );
}

export function RaiseRequestDialog() {
  return (
    <ActionDialog title="Report a repair" description="Your property manager is notified and can assign someone to fix it." action={raiseRequest} submitLabel="Send request"
      trigger={<Button variant="secondary" size="sm"><Plus />Report a repair</Button>}>
      <Field label="What needs fixing"><Input name="title" required placeholder="Bathroom tap is leaking" /></Field>
      <Field label="Details"><Textarea name="description" placeholder="Where it is, since when, and a good time to visit" /></Field>
      <Field label="How urgent is it">
        <Select name="priority" defaultValue="normal">
          <option value="low">It can wait</option>
          <option value="normal">Soon, within a few days</option>
          <option value="urgent">Urgent, it is unsafe or I cannot use the home</option>
        </Select>
      </Field>
    </ActionDialog>
  );
}
