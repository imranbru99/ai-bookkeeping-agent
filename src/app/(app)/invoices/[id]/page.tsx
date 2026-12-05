import { notFound, redirect } from "next/navigation";
import { getInvoice } from "@/lib/books";
import { AppError } from "@/lib/errors";
import { requirePermission, requireUser } from "@/lib/guards";
import { InvoiceDetail } from "@/components/invoice-detail";

export default async function InvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string; jobs?: string; failed?: string }>;
}) {
  const user = await requireUser();
  requirePermission(user, "invoices.read");
  const { id } = await params;
  const query = await searchParams;
  try {
    const invoice = await getInvoice(user, id, "own");
    return (
      <InvoiceDetail
        invoice={invoice}
        basePath="/invoices"
        scope="own"
        canRunJobs={user.permissions.includes("jobs.run")}
        canWrite={user.permissions.includes("invoices.write")}
        query={query}
      />
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "FORBIDDEN") redirect("/403");
    throw error;
  }
}
