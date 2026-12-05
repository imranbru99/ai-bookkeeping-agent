import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { formatDateTime } from "@/lib/format";
import { PageHeader, QueryBanner, StatusBadge } from "@/components/ui";
import { runJobsAction } from "@/server/book-actions";
import { retryJobAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Jobs" };

export default async function JobsPage({ searchParams }: { searchParams: Promise<{ error?: string; success?: string; jobs?: string; failed?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "jobs.read");
  const query = await searchParams;
  const jobs = await prisma.job.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  return (
    <div>
      <PageHeader
        title="Job queue"
        description="INVOICE_PROCESS recomputes totals and duplicate checks. EXPENSE_CATEGORIZE files Uncategorized vendors. The same processor runs from this button and from npm run jobs."
        action={actor.permissions.includes("jobs.run") ? (
          <form action={runJobsAction}><input type="hidden" name="returnTo" value="/admin/jobs" /><button className="btn" type="submit">Run job queue</button></form>
        ) : null}
      />
      <QueryBanner error={query.error} success={query.success} jobs={query.jobs} failed={query.failed} />
      <div className="table-wrap">
        <table>
          <thead><tr><th>When</th><th>Type</th><th>Status</th><th>Result</th><th></th></tr></thead>
          <tbody>
            {jobs.map((job) => (
              <tr key={job.id}>
                <td>{formatDateTime(job.createdAt)}</td>
                <td>{job.type}<br /><span className="text-xs text-muted">{job.payload}</span></td>
                <td><StatusBadge status={job.status} /> · {job.attempts}</td>
                <td>{job.error || job.result}</td>
                <td>
                  {actor.permissions.includes("jobs.run") && job.status !== "running" ? (
                    <form action={retryJobAction}><input type="hidden" name="id" value={job.id} /><button className="btn-quiet" type="submit">Requeue</button></form>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
