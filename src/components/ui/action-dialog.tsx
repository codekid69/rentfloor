"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { LoaderCircle, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { FormState } from "@/app/actions/guards";
import { Button } from "./button";
import { useSheetDrag } from "./use-sheet-drag";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

function Submit({ label, variant, pending }: { label: string; variant?: "primary" | "danger" | "brass"; pending: boolean }) {
  // The label stays in place (invisible) so the button never changes width; the spinner fades in
  // only after 150ms, so a fast save never flashes it.
  return (
    <Button type="submit" variant={variant} disabled={pending} aria-busy={pending} className={cn("relative", pending && "disabled:opacity-100")}>
      <span className={pending ? "invisible" : undefined}>{label}</span>
      {pending && (
        <span className="absolute inset-0 grid place-items-center">
          <LoaderCircle className="pending-spin" aria-hidden />
          <span className="sr-only">Saving</span>
        </span>
      )}
    </Button>
  );
}

/**
 * A dialog that holds a server-action form. Errors stay inside the dialog next to the form;
 * success closes it and shows a toast with the action's own message.
 */
export function ActionDialog({
  trigger, title, description, action, submitLabel, submitVariant, children, wide, redirectTo,
}: {
  redirectTo?: string;
  trigger: React.ReactNode; title: string; description?: string; action: Action;
  submitLabel: string; submitVariant?: "primary" | "danger" | "brass"; children: React.ReactNode; wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const router = useRouter();
  const [error, setError] = useState<string>();
  const panel = useRef<HTMLDivElement>(null);
  const drag = useSheetDrag(panel, () => setOpen(false));

  // The toast is raised here, not from an effect: a successful action often re-renders the list
  // this dialog sits in (a unit becomes let, a charge leaves "Unpaid"), unmounting it before an
  // effect could run.
  const submit = (data: FormData) =>
    startTransition(async () => {
      let res: FormState;
      try {
        res = await action({}, data);
      } catch {
        // Network drop or server crash: keep the form open with what was typed.
        setError("The server did not respond, so nothing was saved. Check your connection and try again.");
        return;
      }
      if (res.ok) {
        setOpen(false);
        toast.success(res.message ?? "Saved.");
        if (redirectTo) router.push(redirectTo);
      } else {
        setError(res.error ?? "That did not save. Try again.");
      }
    });

  return (
    <Dialog.Root open={open} onOpenChange={(o) => { if (o) setError(undefined); setOpen(o); }}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-40" />
        <Dialog.Content
          ref={panel}
          onOpenAutoFocus={(e) => {
            panel.current?.style.removeProperty("--drag");
            // Start in the first field, not on the close button.
            const first = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea");
            // On touch screens, focusing a field would raise the keyboard over the sheet mid-slide,
            // so focus the panel instead; with a mouse, start in the first field.
            e.preventDefault();
            if (first && matchMedia("(pointer: fine)").matches) first.focus();
            else panel.current?.focus();
          }}
          className={`dialog-panel fixed outline-none inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-2xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-[12vh] sm:w-full sm:rounded-2xl sm:p-6 ${wide ? "sm:max-w-xl" : "sm:max-w-md"}`}
        >
          <div {...drag} className="-mx-5 -mt-5 mb-1 flex h-7 cursor-grab touch-none items-center justify-center sm:hidden" aria-hidden>
            <span className="h-1 w-10 rounded-full bg-line-strong" />
          </div>
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <Dialog.Title className="text-lg font-semibold tracking-tight">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="mt-1 text-sm text-ink-2">{description}</Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close className="press -m-1.5 rounded-md p-1.5 text-ink-3 hover:bg-sunken hover:text-ink pointer-coarse:-m-2.5 pointer-coarse:p-2.5" aria-label="Close">
              <X className="size-5" />
            </Dialog.Close>
          </div>
          {/* onSubmit instead of action={...}: React resets a form after an action, which would wipe
              what someone typed when the server rejects it. */}
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              submit(new FormData(e.currentTarget));
            }}
          >
            {children}
            {error && (
              <p role="alert" className="rounded-lg bg-brick-soft px-3 py-2 text-sm text-brick">{error}</p>
            )}
            <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Dialog.Close asChild><Button variant="secondary">Cancel</Button></Dialog.Close>
              <Submit label={submitLabel} variant={submitVariant} pending={pending} />
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
