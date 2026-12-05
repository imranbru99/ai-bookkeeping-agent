import Link from "next/link";
import type { Metadata } from "next";
import { requirePermission, requireUser } from "@/lib/guards";
import { profitAndLoss } from "@/lib/metrics";
import { formatMoney } from "@/lib/money";
import { formatDate, formatMonth, monthValue, shiftMonth } from "@/lib/format";
import { parseMonthParam } from "@/lib/parse";
import { PageHeader } from "@/components/ui";
import { BarList } from "@/components/charts";

export const metadata: Metadata = { title: "Profit and loss" };

export default async function ReportPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const user = await requireUser();
  requirePermission(user, "reports.read");
  const { month: monthParam } = await searchParams;
  const { year, month } = parseMonthParam(monthParam);
  const report = await profitAndLoss(user.id, year, month);
  const previous = shiftMonth(year, month, -1);
  const next = shiftMonth(year, month, 1);
  return (
    <div>
      <PageHeader
        title={`Profit and loss · ${formatMonth(year, month)}`}
        description="Cash basis. Income is payments received in the month on invoices that are not void. Expenses are recorded costs dated in the month. Profit is income minus expenses. The invoiced total is shown so you can see work billed but not yet collected."
      />
      <form className="mb-4 flex flex-wrap items-end gap-2" method="get">
        <label className="label">Month<input className="input" type="month" name="month" defaultValue={monthValue(year, month)} /></label>
        <button className="btn" type="submit">Show month</button>
        <Link className="btn-ghost" href={`/reports?month=${monthValue(previous.year, previous.month)}`}>Previous</Link>
        <Link className="btn-ghost" href={`/reports?month=${monthValue(next.year, next.month)}`}>Next</Link>
      </form>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          ["Cash income", report.incomeCents],
          ["Expenses", report.expenseCents],
          ["Profit", report.profitCents],
          ["Invoiced", report.invoicedCents],
        ].map(([label, cents]) => (
          <article key={String(label)} className="card">
            <h2 className="text-sm uppercase tracking-wide text-muted">{label}</h2>
            <p className="metric mt-2">{formatMoney(Number(cents))}</p>
          </article>
        ))}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="text-2xl">Expenses by category</h2>
          <div className="mt-4">
            <BarList caption="Expenses by category" money items={report.categories.map((row) => ({ label: row.name, value: row.amountCents }))} />
          </div>
        </section>
        <section className="card">
          <h2 className="text-2xl">Payments received</h2>
          {report.payments.length === 0 ? <p className="mt-3 text-muted">No payments in this month.</p> : (
            <ul className="mt-3 space-y-2">
              {report.payments.map((payment) => (
                <li key={payment.id} className="flex justify-between gap-3">
                  <span>{formatDate(payment.paidAt)} · {payment.invoice.number} · {payment.invoice.client.name}</span>
                  <span className="num">{formatMoney(payment.amountCents)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="mt-6">
        <h2 className="mb-3 text-2xl">Invoices issued</h2>
        {report.invoices.length === 0 ? <p className="text-muted">No issued invoices in this month. Drafts and voids are excluded.</p> : (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Number</th><th>Client</th><th>Issued</th><th className="num">Total</th></tr></thead>
              <tbody>
                {report.invoices.map((invoice) => (
                  <tr key={invoice.id}>
                    <td><Link href={`/invoices/${invoice.id}`}>{invoice.number}</Link></td>
                    <td>{invoice.client.name}</td>
                    <td>{formatDate(invoice.issueDate)}</td>
                    <td className="num">{formatMoney(invoice.totalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
