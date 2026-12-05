import Link from "next/link";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { balanceCents, formatBps, formatMoney, formatQty, paidCents } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { PAYMENT_METHODS } from "@/lib/site";
import { PageHeader, QueryBanner, StatusBadge } from "./ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "./forms";
import { deleteInvoiceAction, deletePaymentAction, invoiceStatusAction, queueInvoiceAction, recordPaymentAction, runJobsAction } from "@/server/book-actions";

type InvoiceRecord = {
  id: string;
  number: string;
  status: string;
  issueDate: Date;
  dueDate: Date;
  taxRateBps: number;
  notes: string;
  subtotalCents: number;
  taxCents: number;
  totalCents: number;
  duplicateWarning: boolean;
  duplicateOfId: string | null;
  userId: string;
  client: { name: string; email: string; company: string; address: string };
  user: { name: string; email: string };
  lines: { id: string; description: string; qtyHundredths: number; unitAmountCents: number; lineTotalCents: number }[];
  payments: { id: string; amountCents: number; paidAt: Date; method: string; note: string }[];
};

export async function InvoiceDetail({
  invoice,
  basePath,
  scope,
  canRunJobs,
  canWrite,
  query,
}: {
  invoice: InvoiceRecord;
  basePath: string;
  scope: "own" | "all";
  canRunJobs: boolean;
  canWrite: boolean;
  query: { error?: string; success?: string; jobs?: string; failed?: string };
}) {
  const paid = paidCents(invoice.payments);
  const balance = balanceCents(invoice.totalCents, invoice.payments);
  const duplicateFilters: Prisma.InvoiceWhereInput[] = [{ duplicateOfId: invoice.id }];
  if (invoice.duplicateOfId) duplicateFilters.push({ id: invoice.duplicateOfId });
  const related = invoice.duplicateWarning
    ? await prisma.invoice.findMany({
        where: { id: { not: invoice.id }, status: { not: "void" }, OR: duplicateFilters },
        select: { id: true, number: true },
      })
    : [];
  const pending = await prisma.job.count({
    where: { status: "pending", payload: { contains: `"invoiceId":"${invoice.id}"` } },
  });

  return (
    <div>
      <PageHeader
        eyebrow={invoice.user.email}
        title={invoice.number}
        description={`${invoice.client.name}${invoice.client.company ? ` · ${invoice.client.company}` : ""}`}
        action={
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={invoice.status} />
            {canWrite && invoice.status !== "void" && invoice.status !== "paid" && invoice.status !== "partial" ? (
              <Link className="btn-ghost" href={`${basePath}/${invoice.id}/edit`}>Edit</Link>
            ) : null}
            {canWrite && (invoice.status === "paid" || invoice.status === "partial") ? (
              <Link className="btn-ghost" href={`${basePath}/${invoice.id}/edit`}>Edit note</Link>
            ) : null}
          </div>
        }
      />
      <QueryBanner {...query} />
      {invoice.duplicateWarning ? (
        <div className="alert alert-warn" role="status">
          Possible duplicate. Same client, same total, and an issue date within 3 days
          {related.length > 0 ? (
            <>
              :{" "}
              {related.map((item, index) => (
                <span key={item.id}>
                  {index > 0 ? ", " : ""}
                  <Link href={`${basePath}/${item.id}`} className="font-semibold underline">{item.number}</Link>
                </span>
              ))}
            </>
          ) : null}
          . The warning does not block sending.
        </div>
      ) : null}
      {pending > 0 ? (
        <p className="alert alert-warn">
          {pending} processing job{pending === 1 ? "" : "s"} waiting. Duplicate detection updates when the queue runs.
        </p>
      ) : null}
      <div className="grid gap-4 lg:grid-cols-[1.4fr_0.8fr]">
        <section className="card">
          <dl className="grid gap-3 sm:grid-cols-2">
            <div><dt className="text-sm text-muted">Issue date</dt><dd>{formatDate(invoice.issueDate)}</dd></div>
            <div><dt className="text-sm text-muted">Due date</dt><dd>{formatDate(invoice.dueDate)}</dd></div>
            <div><dt className="text-sm text-muted">Tax</dt><dd>{formatBps(invoice.taxRateBps)}</dd></div>
            <div><dt className="text-sm text-muted">Client email</dt><dd>{invoice.client.email}</dd></div>
          </dl>
          {invoice.client.address ? <p className="mt-3 whitespace-pre-wrap text-sm text-muted">{invoice.client.address}</p> : null}
          <div className="table-wrap mt-4">
            <table>
              <caption className="sr-only">Invoice lines</caption>
              <thead>
                <tr>
                  <th>Description</th>
                  <th className="num">Qty</th>
                  <th className="num">Unit</th>
                  <th className="num">Amount</th>
                </tr>
              </thead>
              <tbody>
                {invoice.lines.map((line) => (
                  <tr key={line.id}>
                    <td>{line.description}</td>
                    <td className="num">{formatQty(line.qtyHundredths)}</td>
                    <td className="num">{formatMoney(line.unitAmountCents)}</td>
                    <td className="num">{formatMoney(line.lineTotalCents)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <dl className="mt-4 grid gap-1 text-right">
            <div>Subtotal {formatMoney(invoice.subtotalCents)}</div>
            <div>Tax {formatMoney(invoice.taxCents)}</div>
            <div className="text-xl">Total {formatMoney(invoice.totalCents)}</div>
            <div>Paid {formatMoney(paid)}</div>
            <div className="font-semibold">Open balance {formatMoney(balance)}</div>
          </dl>
          {invoice.notes ? <p className="mt-4 whitespace-pre-wrap border-t border-line pt-3">{invoice.notes}</p> : null}
        </section>
        <div className="grid gap-4 content-start">
          {canWrite ? (
            <section className="card">
              <h2 className="text-xl">Status</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {invoice.status === "draft" ? (
                  <form action={invoiceStatusAction}>
                    <input type="hidden" name="id" value={invoice.id} />
                    <input type="hidden" name="scope" value={scope} />
                    <input type="hidden" name="status" value="sent" />
                    <input type="hidden" name="returnTo" value={`${basePath}/${invoice.id}`} />
                    <SubmitButton>Mark sent</SubmitButton>
                  </form>
                ) : null}
                {invoice.status === "sent" && paid === 0 ? (
                  <form action={invoiceStatusAction}>
                    <input type="hidden" name="id" value={invoice.id} />
                    <input type="hidden" name="scope" value={scope} />
                    <input type="hidden" name="status" value="draft" />
                    <input type="hidden" name="returnTo" value={`${basePath}/${invoice.id}`} />
                    <button className="btn-ghost" type="submit">Return to draft</button>
                  </form>
                ) : null}
                {(invoice.status === "draft" || invoice.status === "sent") && paid === 0 ? (
                  <form action={invoiceStatusAction}>
                    <input type="hidden" name="id" value={invoice.id} />
                    <input type="hidden" name="scope" value={scope} />
                    <input type="hidden" name="status" value="void" />
                    <input type="hidden" name="returnTo" value={`${basePath}/${invoice.id}`} />
                    <ConfirmSubmit label="Void invoice" message="Void this unpaid invoice?" />
                  </form>
                ) : null}
                <form action={queueInvoiceAction}>
                  <input type="hidden" name="id" value={invoice.id} />
                  <input type="hidden" name="scope" value={scope} />
                  <input type="hidden" name="returnTo" value={`${basePath}/${invoice.id}`} />
                  <button className="btn-quiet" type="submit">Queue processing</button>
                </form>
                {canRunJobs ? (
                  <form action={runJobsAction}>
                    <input type="hidden" name="returnTo" value={`${basePath}/${invoice.id}`} />
                    <button className="btn-quiet" type="submit">Run job queue</button>
                  </form>
                ) : null}
              </div>
              {["draft", "sent", "void"].includes(invoice.status) && paid === 0 ? (
                <form action={deleteInvoiceAction} className="mt-3">
                  <input type="hidden" name="id" value={invoice.id} />
                  <input type="hidden" name="scope" value={scope} />
                  <input type="hidden" name="returnTo" value={basePath} />
                  <ConfirmSubmit label="Delete invoice" message={`Delete ${invoice.number}? This cannot be undone.`} />
                </form>
              ) : null}
            </section>
          ) : null}
          <section className="card">
            <h2 className="text-xl">Payments</h2>
            {invoice.payments.length === 0 ? <p className="mt-2 text-sm text-muted">No payments recorded.</p> : (
              <ul className="mt-3 space-y-2">
                {invoice.payments.map((payment) => (
                  <li key={payment.id} className="flex items-start justify-between gap-3 border-b border-line pb-2">
                    <div>
                      <p className="font-semibold">{formatMoney(payment.amountCents)} · {payment.method}</p>
                      <p className="text-sm text-muted">{formatDate(payment.paidAt)}{payment.note ? ` · ${payment.note}` : ""}</p>
                    </div>
                    {canWrite ? (
                      <form action={deletePaymentAction}>
                        <input type="hidden" name="id" value={payment.id} />
                        <input type="hidden" name="scope" value={scope} />
                        <input type="hidden" name="returnTo" value={`${basePath}/${invoice.id}`} />
                        <ConfirmSubmit label="Remove" message="Remove this payment and recalculate the status?" className="btn-quiet" />
                      </form>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
            {canWrite && (invoice.status === "sent" || invoice.status === "partial") && balance > 0 ? (
              <StatefulForm action={recordPaymentAction} className="mt-4 grid gap-3">
                <input type="hidden" name="invoiceId" value={invoice.id} />
                <input type="hidden" name="scope" value={scope} />
                <label className="label">Amount<input className="input" name="amount" inputMode="decimal" required /></label>
                <label className="label">Date<input className="input" type="date" name="paidAt" required /></label>
                <label className="label">
                  Method
                  <select className="select" name="method" defaultValue="Bank transfer">
                    {PAYMENT_METHODS.map((method) => <option key={method}>{method}</option>)}
                  </select>
                </label>
                <label className="label">Note<input className="input" name="note" /></label>
                <SubmitButton>Record payment</SubmitButton>
              </StatefulForm>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
