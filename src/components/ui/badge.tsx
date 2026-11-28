import { cn } from "@/lib/utils";

type Tone = "moss" | "brick" | "amber" | "neutral" | "brass" | "ink";
const tones: Record<Tone, string> = {
  moss: "bg-moss-soft text-moss-ink",
  brick: "bg-brick-soft text-brick",
  amber: "bg-amber-soft text-amber-ink",
  brass: "bg-brass-soft text-brass-ink",
  neutral: "bg-sunken text-ink-2",
  ink: "bg-ink text-white",
};

export function Badge({ tone = "neutral", children, className }: { tone?: Tone; children: React.ReactNode; className?: string }) {
  return (
    <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-medium whitespace-nowrap", tones[tone], className)}>
      {children}
    </span>
  );
}

const charge = {
  paid: ["moss", "Paid"], partial: ["amber", "Part paid"], due: ["neutral", "Due"], overdue: ["brick", "Overdue"],
} as const;
export const ChargeBadge = ({ status }: { status: keyof typeof charge }) => <Badge tone={charge[status][0]}>{charge[status][1]}</Badge>;

const req = { open: ["amber", "Open"], in_progress: ["brass", "In progress"], resolved: ["moss", "Resolved"] } as const;
export const RequestBadge = ({ status }: { status: keyof typeof req }) => <Badge tone={req[status][0]}>{req[status][1]}</Badge>;

export const PriorityMark = ({ priority }: { priority: "low" | "normal" | "urgent" }) =>
  priority === "urgent" ? <Badge tone="brick">Urgent</Badge> : priority === "low" ? <span className="text-xs text-ink-3">Low priority</span> : null;
