import { RequestDialog, UpdateRequestDialog } from "@/components/app/forms";
import { PriorityMark, RequestBadge } from "@/components/ui/badge";
import { Empty, PageHeader, Panel } from "@/components/ui/page";
import { LinkTabs } from "@/components/ui/tabs";
import { requireManager } from "@/lib/auth";
import { getFormOptions, listRequests } from "@/lib/data";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Repairs" };

export default async function Maintenance({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const s = await requireManager();
  const { status: raw } = await searchParams;
  const status = ["active", "open", "in_progress", "resolved", "all"].includes(raw ?? "") ? raw! : "active";
  const [all, opts] = await Promise.all([listRequests(s.userId), getFormOptions(s.userId)]);
  const pick = (st: string) => st === "all" ? all : st === "active" ? all.filter((r) => r.status !== "resolved") : all.filter((r) => r.status === st);
  const rows = pick(status);

  return (
    <>
      <PageHeader title="Repairs" sub="Requests from tenants and ones you log yourself. Urgent ones stay at the top." actions={<RequestDialog units={opts.units} />} />
      <div className="mb-4">
        <LinkTabs label="Filter by status" active={status} items={[
          { value: "active", label: "Not resolved", count: pick("active").length, href: "/maintenance" },
          { value: "open", label: "Open", count: pick("open").length, href: "/maintenance?status=open" },
          { value: "in_progress", label: "In progress", count: pick("in_progress").length, href: "/maintenance?status=in_progress" },
          { value: "resolved", label: "Resolved", count: pick("resolved").length, href: "/maintenance?status=resolved" },
        ]} />
      </div>
      <Panel flush>
        {rows.length ? (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-start sm:px-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-medium">{r.title}</p>
                    <RequestBadge status={r.status} />
                    <PriorityMark priority={r.priority} />
                  </div>
                  {r.description && <p className="mt-1 max-w-prose text-sm text-pretty text-ink-2">{r.description}</p>}
                  <p className="mt-1.5 text-[13px] text-ink-3">
                    {r.property_name} {r.unit_label}. Raised by {r.reporter ?? "a former user"} on {fmtDate(r.created_at)}
                    {r.assignee ? `. Assigned to ${r.assignee}` : ""}
                    {r.status === "resolved" ? `. Resolved ${fmtDate(r.updated_at)}` : ""}.
                  </p>
                </div>
                <UpdateRequestDialog r={r} />
              </li>
            ))}
          </ul>
        ) : (
          <Empty title={status === "resolved" ? "Nothing resolved yet" : "No repairs waiting"} body="When a tenant raises a request from their portal, it shows up here." />
        )}
      </Panel>
    </>
  );
}
