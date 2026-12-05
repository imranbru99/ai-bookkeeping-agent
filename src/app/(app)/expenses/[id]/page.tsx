import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { getExpense } from "@/lib/books";
import { AppError } from "@/lib/errors";
import { requirePermission, requireUser } from "@/lib/guards";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { ConfirmSubmit } from "@/components/forms";
import { PageHeader, QueryBanner, StatusBadge } from "@/components/ui";
import { deleteExpenseAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "Expense" };

export default async function ExpensePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  requirePermission(user, "expenses.read");
  const { id } = await params;
  const query = await searchParams;
  try {
    const expense = await getExpense(user, id, "own");
    return (
      <div className="max-w-2xl">
        <PageHeader title={expense.vendor} description={formatDate(expense.date)} action={<StatusBadge status={expense.status} />} />
        <QueryBanner error={query.error} />
        <section className="card">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-sm text-muted">Amount</dt><dd className="text-2xl">{formatMoney(expense.amountCents)}</dd></div>
            <div><dt className="text-sm text-muted">Category</dt><dd>{expense.category.name}</dd></div>
            <div><dt className="text-sm text-muted">Source</dt><dd>{expense.categorySource === "rules" ? "Assigned by keyword rules" : "Chosen manually"}</dd></div>
          </dl>
          {expense.receiptNote ? <p className="mt-4 whitespace-pre-wrap">{expense.receiptNote}</p> : null}
          {expense.mediaAsset ? <p className="mt-4"><a href={expense.mediaAsset.url}>Open receipt file</a></p> : null}
          <div className="mt-4 flex gap-2">
            {user.permissions.includes("expenses.write") ? <Link className="btn-ghost" href={`/expenses/${expense.id}/edit`}>Edit</Link> : null}
          </div>
          {user.permissions.includes("expenses.write") ? (
            <form action={deleteExpenseAction} className="mt-4">
              <input type="hidden" name="id" value={expense.id} />
              <input type="hidden" name="scope" value="own" />
              <input type="hidden" name="returnTo" value="/expenses" />
              <ConfirmSubmit label="Delete expense" message="Delete this expense from the ledger?" />
            </form>
          ) : null}
        </section>
      </div>
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "FORBIDDEN") redirect("/403");
    throw error;
  }
}
