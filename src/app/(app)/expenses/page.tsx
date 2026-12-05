import Link from "next/link";
import type { Metadata } from "next";
import { listExpenses } from "@/lib/books";
import { requirePermission, requireUser } from "@/lib/guards";
import { parsePage } from "@/lib/parse";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { EmptyState, PageHeader, Pager, QueryBanner, StatusBadge } from "@/components/ui";

export const metadata: Metadata = { title: "Expenses" };

export default async function ExpensesPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; error?: string }> }) {
  const user = await requireUser();
  requirePermission(user, "expenses.read");
  const query = await searchParams;
  const result = await listExpenses(user, "own", { q: query.q, page: parsePage(query.page) });
  return (
    <div>
      <PageHeader title="Expenses" description="Leave the category as Uncategorized to let the keyword job file it." action={<Link className="btn" href="/expenses/new">New expense</Link>} />
      <QueryBanner error={query.error} />
      <form className="mb-4 flex gap-2" method="get">
        <label className="label min-w-0 flex-1">Search<input className="input" name="q" defaultValue={query.q || ""} /></label>
        <button className="btn self-end" type="submit">Search</button>
      </form>
      {result.rows.length === 0 ? <EmptyState title="No expenses" body="Record a vendor, an amount, and a date." href="/expenses/new" label="New expense" /> : (
        <div className="table-wrap">
          <table>
            <thead><tr><th>Date</th><th>Vendor</th><th>Category</th><th>Status</th><th className="num">Amount</th></tr></thead>
            <tbody>
              {result.rows.map((expense) => (
                <tr key={expense.id}>
                  <td>{formatDate(expense.date)}</td>
                  <td><Link href={`/expenses/${expense.id}`}>{expense.vendor}</Link></td>
                  <td>{expense.category.name}{expense.categorySource === "rules" ? " · rules" : ""}</td>
                  <td><StatusBadge status={expense.status} /></td>
                  <td className="num">{formatMoney(expense.amountCents)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager page={result.page} pages={result.pages} path="/expenses" params={{ q: query.q }} />
    </div>
  );
}
