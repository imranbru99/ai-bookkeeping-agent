import Link from "next/link";
import type { Metadata } from "next";
import { requirePermission, requireUser } from "@/lib/guards";
import { adminOverview } from "@/lib/metrics";
import { formatMoney } from "@/lib/money";
import { PageHeader, QueryBanner } from "@/components/ui";
import { BarList } from "@/components/charts";
import { runJobsAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "Admin" };

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ error?: string; jobs?: string; failed?: string }> }) {
  const user = await requireUser();
  requirePermission(user, "admin.access");
  const query = await searchParams;
  const data = await adminOverview();
  const cards = [
    ["Users", String(data.userCount)],
    ["Invoices", String(data.invoiceCount)],
    ["Recorded expenses", String(data.expenseCount)],
    ["Outstanding", formatMoney(data.snapshot.outstandingCents)],
    ["Pending jobs", String(data.pendingJobs)],
    ["New messages", String(data.newMessages)],
  ];
  return (
    <div>
      <PageHeader
        title="Admin desk"
        description="Charts cover every ledger. Feature flags and the job queue live under settings and jobs."
        action={
          user.permissions.includes("jobs.run") ? (
            <form action={runJobsAction}>
              <input type="hidden" name="returnTo" value="/admin" />
              <button className="btn" type="submit">Run job queue</button>
            </form>
          ) : null
        }
      />
      <QueryBanner error={query.error} jobs={query.jobs} failed={query.failed} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map(([label, value]) => (
          <article key={label} className="card">
            <h2 className="text-sm uppercase tracking-wide text-muted">{label}</h2>
            <p className="metric mt-2">{value}</p>
          </article>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-4 text-2xl">Invoice status</h2>
          <BarList caption="Invoices by status" items={data.invoiceStatus} />
        </section>
        <section className="card">
          <h2 className="mb-4 text-2xl">Expenses by category</h2>
          <BarList caption="Recorded expenses by category" money items={data.expenseByCategory} />
        </section>
      </div>
      {user.permissions.includes("export.csv") ? (
        <p className="mt-6 flex gap-4">
          <Link href="/api/export/invoices">Download invoices CSV</Link>
          <Link href="/api/export/expenses">Download expenses CSV</Link>
        </p>
      ) : null}
    </div>
  );
}
