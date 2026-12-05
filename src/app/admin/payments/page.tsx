import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { formatMoney } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { ConfirmSubmit } from "@/components/forms";
import { deletePaymentAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "Payments" };

export default async function PaymentsPage() {
  const actor = await requireUser();
  requirePermission(actor, "invoices.read");
  const payments = await prisma.payment.findMany({
    include: { invoice: { include: { client: true, user: true } } },
    orderBy: { paidAt: "desc" },
    take: 100,
  });
  return (
    <div>
      <PageHeader title="Payments" description="Removing a payment recalculates the invoice status and queues processing." />
      <div className="table-wrap">
        <table>
          <thead><tr><th>Date</th><th>Invoice</th><th>Client</th><th>Method</th><th className="num">Amount</th><th></th></tr></thead>
          <tbody>
            {payments.map((payment) => (
              <tr key={payment.id}>
                <td>{formatDate(payment.paidAt)}</td>
                <td><Link href={`/admin/invoices/${payment.invoiceId}`}>{payment.invoice.number}</Link></td>
                <td>{payment.invoice.client.name}</td>
                <td>{payment.method}</td>
                <td className="num">{formatMoney(payment.amountCents)}</td>
                <td>
                  {actor.permissions.includes("payments.write") ? (
                    <form action={deletePaymentAction}>
                      <input type="hidden" name="id" value={payment.id} />
                      <input type="hidden" name="scope" value="all" />
                      <input type="hidden" name="returnTo" value="/admin/payments" />
                      <ConfirmSubmit label="Remove" message="Remove this payment?" className="btn-quiet" />
                    </form>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
