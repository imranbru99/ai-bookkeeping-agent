import type { Metadata } from "next";
import { listAudit } from "@/lib/admin";
import { requirePermission, requireUser } from "@/lib/guards";
import { parsePage } from "@/lib/parse";
import { formatDateTime } from "@/lib/format";
import { PageHeader, Pager } from "@/components/ui";

export const metadata: Metadata = { title: "Audit log" };

const types = ["all", "Invoice", "Expense", "Payment", "Client", "User", "Role", "Job", "Setting", "BlogPost", "ContactMessage"];

export default async function AuditPage({ searchParams }: { searchParams: Promise<{ entityType?: string; page?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "audit.read");
  const query = await searchParams;
  const result = await listAudit(actor, query.entityType || "all", parsePage(query.page));
  return (
    <div>
      <PageHeader title="Audit log" description="Creates, updates, deletes, sign-ins, and job runs." />
      <form className="mb-4 flex gap-2" method="get">
        <label className="label">Entity
          <select className="select" name="entityType" defaultValue={query.entityType || "all"}>
            {types.map((type) => <option key={type}>{type}</option>)}
          </select>
        </label>
        <button className="btn self-end" type="submit">Filter</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Summary</th></tr></thead>
          <tbody>
            {result.rows.map((row) => (
              <tr key={row.id}>
                <td>{formatDateTime(row.createdAt)}</td>
                <td>{row.actor?.email || "system"}</td>
                <td>{row.action}<br /><span className="text-xs text-muted">{row.entityType}</span></td>
                <td>{row.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={result.page} pages={result.pages} path="/admin/audit" params={{ entityType: query.entityType }} />
    </div>
  );
}
