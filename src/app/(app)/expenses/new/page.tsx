import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader } from "@/components/ui";
import { ExpenseForm } from "@/components/expense-form";
import { createOwnExpenseAction } from "@/server/book-actions";
import { toDateInput } from "@/lib/parse";

export const metadata: Metadata = { title: "New expense" };

export default async function NewExpensePage() {
  const user = await requireUser();
  requirePermission(user, "expenses.write");
  const categories = await prisma.category.findMany({ orderBy: { name: "asc" } });
  return (
    <div className="max-w-xl">
      <PageHeader title="New expense" description="Uncategorized expenses are queued for the vendor keyword map." />
      <ExpenseForm action={createOwnExpenseAction} scope="own" categories={categories} submitLabel="Save expense" initial={{ date: toDateInput(new Date()) }} />
    </div>
  );
}
