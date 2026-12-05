import Link from "next/link";
import type { Metadata } from "next";
import { requireUser } from "@/lib/guards";
import { ledgerSnapshot } from "@/lib/metrics";
import { prisma } from "@/lib/prisma";
import { balanceCents, formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { startOfTodayUtc } from "@/lib/parse";
import { StatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const user = await requireUser();
  const snapshot = await ledgerSnapshot(user.id);
  const today = startOfTodayUtc();
  const [recent, openInvoices] = await Promise.all([
    prisma.invoice.findMany({
      where: { userId: user.id },
      include: { client: true, payments: true },
      orderBy: { issueDate: "desc" },
      take: 6,
    }),
    prisma.invoice.findMany({
      where: { userId: user.id, status: { in: ["sent", "partial"] } },
      include: { client: true, payments: true },
      orderBy: { dueDate: "asc" },
    }),
  ]);
  const overdue = openInvoices.filter((invoice) => balanceCents(invoice.totalCents, invoice.payments) > 0 && invoice.dueDate < today);
  const cards = [
    ["Outstanding receivables", formatMoney(snapshot.outstandingCents), "Unpaid balance on sent and partial invoices."],
    ["Expenses this month", formatMoney(snapshot.expensesThisMonthCents), "Recorded expenses dated in the current UTC month."],
    ["Paid this month", formatMoney(snapshot.paidThisMonthCents), "Payments received this month on invoices that are not void."],
    ["Overdue", String(snapshot.overdueCount), "Sent or partial invoices with a balance and a due date before today."],
  ];
  return (
    <div>
      <h1 className="text-4xl">Dashboard</h1>
      <p className="mt-2 text-muted">{user.name}{user.businessName ? ` · ${user.businessName}` : ""}</p>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(([label, value, detail]) => (
          <article key={label} className="card">
            <h2 className="text-sm font-semibold uppercase tracking-wide text-muted">{label}</h2>
            <p className="metric mt-2">{value}</p>
            <p className="mt-2 text-sm text-muted">{detail}</p>
          </article>
        ))}
      </div>
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <section>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-2xl">Recent invoices</h2>
            <Link href="/invoices">All invoices</Link>
          </div>
          {recent.length === 0 ? (
            <div className="card">
              <p>No invoices yet.</p>
              <Link className="btn mt-3" href="/clients/new">Add a client first</Link>
            </div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Number</th><th>Client</th><th>Status</th><th className="num">Balance</th></tr></thead>
                <tbody>
                  {recent.map((invoice) => (
                    <tr key={invoice.id}>
                      <td><Link href={`/invoices/${invoice.id}`}>{invoice.number}</Link></td>
                      <td>{invoice.client.name}</td>
                      <td><StatusBadge status={invoice.status} /></td>
                      <td className="num">{formatMoney(balanceCents(invoice.totalCents, invoice.payments))}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
        <section>
          <h2 className="mb-3 text-2xl">Overdue</h2>
          {overdue.length === 0 ? <div className="card"><p>No overdue invoices.</p></div> : (
            <ul className="space-y-3">
              {overdue.map((invoice) => (
                <li key={invoice.id} className="card">
                  <Link className="font-semibold" href={`/invoices/${invoice.id}`}>{invoice.number}</Link>
                  <p className="text-sm text-muted">{invoice.client.name} · due {formatDate(invoice.dueDate)} · {formatMoney(balanceCents(invoice.totalCents, invoice.payments))} open</p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
