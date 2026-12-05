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
import { updateExpenseAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "Edit expense" };

export default async function EditExpensePage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  requirePermission(user, "expenses.write");
  const { id } = await params;
  try {
    const [expense, categories] = await Promise.all([
      getExpense(user, id, "own"),
      prisma.category.findMany({ orderBy: { name: "asc" } }),
    ]);
    return (
      <div className="max-w-xl">
        <PageHeader title={`Edit ${expense.vendor}`} />
        <ExpenseForm
          action={updateExpenseAction}
          scope="own"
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
      </div>
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "FORBIDDEN") redirect("/403");
    throw error;
  }
}
