import { notFound, redirect } from "next/navigation";
import { getInvoice } from "@/lib/books";
import { AppError } from "@/lib/errors";
import { requirePermission, requireUser } from "@/lib/guards";
import { InvoiceDetail } from "@/components/invoice-detail";

export default async function AdminInvoicePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; success?: string; jobs?: string; failed?: string }>;
}) {
  const actor = await requireUser();
  requirePermission(actor, "invoices.read");
  const { id } = await params;
  try {
    const invoice = await getInvoice(actor, id, "all");
    return (
      <InvoiceDetail
        invoice={invoice}
        basePath="/admin/invoices"
        scope="all"
        canRunJobs={actor.permissions.includes("jobs.run")}
        canWrite={actor.permissions.includes("invoices.write")}
        query={await searchParams}
      />
    );
  } catch (error) {
    if (error instanceof AppError && error.code === "NOT_FOUND") notFound();
    if (error instanceof AppError && error.code === "FORBIDDEN") redirect("/403");
    throw error;
  }
}
