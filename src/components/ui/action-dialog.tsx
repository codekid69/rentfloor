"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { useFormStatus } from "react-dom";
import { toast } from "sonner";
import type { FormState } from "@/app/actions/guards";
import { Button } from "./button";
import { useSheetDrag } from "./use-sheet-drag";

type Action = (state: FormState, form: FormData) => Promise<FormState>;

function Submit({ label, variant }: { label: string; variant?: "primary" | "danger" | "brass" }) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" variant={variant} disabled={pending} aria-busy={pending}>
      {pending ? "Saving…" : label}
    </Button>
  );
}

/**
 * A dialog that holds a server-action form. Errors stay inside the dialog next to the form;
 * success closes it and shows a toast with the action's own message.
 */
export function ActionDialog({
  trigger, title, description, action, submitLabel, submitVariant, children, wide,
}: {
  trigger: React.ReactNode; title: string; description?: string; action: Action;
  submitLabel: string; submitVariant?: "primary" | "danger" | "brass"; children: React.ReactNode; wide?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, formAction] = useActionState(action, {});
  const last = useRef(state);
  const panel = useRef<HTMLDivElement>(null);
  const drag = useSheetDrag(panel, () => setOpen(false));

  useEffect(() => {
    if (state === last.current) return;
    last.current = state;
    if (state.ok) {
      setOpen(false);
      toast.success(state.message ?? "Saved.");
    }
  }, [state]);

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay fixed inset-0 z-40" />
        <Dialog.Content
          ref={panel}
          onOpenAutoFocus={(e) => {
            panel.current?.style.removeProperty("--drag");
            // Start in the first field, not on the close button.
            const first = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("input:not([type=hidden]), select, textarea");
            if (first) { e.preventDefault(); first.focus(); }
          }}
          className={`dialog-panel fixed inset-x-0 bottom-0 z-50 max-h-[92dvh] overflow-y-auto rounded-t-2xl bg-surface p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] shadow-xl sm:inset-x-auto sm:bottom-auto sm:left-1/2 sm:top-[12vh] sm:w-full sm:rounded-2xl sm:p-6 ${wide ? "sm:max-w-xl" : "sm:max-w-md"}`}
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
          <form action={formAction} className="grid gap-4">
            {children}
            {state.error && !state.ok && (
              <p role="alert" className="rounded-lg bg-brick-soft px-3 py-2 text-sm text-brick">{state.error}</p>
            )}
            <div className="mt-1 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Dialog.Close asChild><Button variant="secondary">Cancel</Button></Dialog.Close>
              <Submit label={submitLabel} variant={submitVariant} />
            </div>
          </form>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
