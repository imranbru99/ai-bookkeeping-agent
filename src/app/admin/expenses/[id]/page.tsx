import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { getExpense } from "@/lib/books";
import { AppError } from "@/lib/errors";
import { requirePermission, requireUser } from "@/lib/guards";
import { dollarsToInput } from "@/lib/money";
import { toDateInput } from "@/lib/parse";
import { PageHeader } from "@/components/ui";
import { ExpenseForm } from "@/components/expense-form";
import { ConfirmSubmit } from "@/components/forms";
import { deleteExpenseAction, updateExpenseAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "Edit expense" };

export default async function AdminExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const actor = await requireUser();
  requirePermission(actor, "expenses.read");
  const { id } = await params;
  try {
    const [expense, categories] = await Promise.all([
      getExpense(actor, id, "all"),
      prisma.category.findMany({ orderBy: { name: "asc" } }),
    ]);
    return (
      <div className="max-w-xl">
        <PageHeader title={expense.vendor} description={`${expense.user.email} · ${expense.categorySource}`} />
        {expense.mediaAsset ? <p className="mb-4"><a href={expense.mediaAsset.url}>Open receipt</a></p> : null}
        {actor.permissions.includes("expenses.write") ? (
          <>
            <ExpenseForm
              action={updateExpenseAction}
              scope="all"
              categories={categories}
              submitLabel="Save expense"
              initial={{
                id: expense.id,
                vendor: expense.vendor,
                amount: dollarsToInput(expense.amountCents),
                categoryId: expense.categoryId,
                date: toDateInput(expense.date),
                receiptNote: expense.receiptNote,
                status: expense.status,
              }}
            />
            <form action={deleteExpenseAction} className="mt-4">
              <input type="hidden" name="id" value={expense.id} />
              <input type="hidden" name="scope" value="all" />
              <input type="hidden" name="returnTo" value="/admin/expenses" />
              <ConfirmSubmit label="Delete expense" message="Delete this expense?" />
            </form>
          </>
        ) : null}
      </div>
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "FORBIDDEN") redirect("/403");
    throw error;
  }
}
