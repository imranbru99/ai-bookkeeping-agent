import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { listExpenses } from "@/lib/books";
import { requirePermission, requireUser } from "@/lib/guards";
import { parsePage, toDateInput } from "@/lib/parse";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { PageHeader, Pager, QueryBanner, StatusBadge } from "@/components/ui";
import { ExpenseForm } from "@/components/expense-form";
import { createAdminExpenseAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "All expenses" };

export default async function AdminExpensesPage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string; error?: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "expenses.read");
  const query = await searchParams;
  const [result, categories, users] = await Promise.all([
    listExpenses(actor, "all", { q: query.q, page: parsePage(query.page) }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true } }),
  ]);
  return (
    <div>
      <PageHeader title="All expenses" action={actor.permissions.includes("export.csv") ? <Link className="btn-ghost" href="/api/export/expenses">CSV</Link> : null} />
      <QueryBanner error={query.error} />
      <form className="mb-4 flex gap-2" method="get">
        <input className="input" name="q" defaultValue={query.q || ""} aria-label="Search expenses" />
        <button className="btn" type="submit">Search</button>
      </form>
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Owner</th><th>Vendor</th><th>Category</th><th>Status</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {result.rows.map((expense) => (
              <tr key={expense.id}>
                <td>{formatDate(expense.date)}</td>
                <td>{expense.user.email}</td>
                <td><Link href={`/admin/expenses/${expense.id}`}>{expense.vendor}</Link></td>
                <td>{expense.category.name}</td>
                <td><StatusBadge status={expense.status} /></td>
                <td className="num">{formatMoney(expense.amountCents)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pager page={result.page} pages={result.pages} path="/admin/expenses" params={{ q: query.q }} />
      {actor.permissions.includes("expenses.write") ? (
        <section className="mt-8 max-w-xl">
          <h2 className="mb-3 text-2xl">Add an expense</h2>
          <ExpenseForm action={createAdminExpenseAction} scope="all" categories={categories} users={users} submitLabel="Save expense" initial={{ date: toDateInput(new Date()) }} />
        </section>
      ) : null}
    </div>
  );
}
