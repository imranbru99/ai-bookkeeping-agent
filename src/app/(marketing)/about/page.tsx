import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "About",
  description: "BooksAgent is a ledger for freelancers and small firms, with a job queue ready for a future model.",
};

export default function AboutPage() {
  return (
    <article className="mx-auto max-w-3xl px-4 py-14">
      <p className="text-sm font-semibold uppercase tracking-wide text-copper">About</p>
      <h1 className="mt-2 text-4xl">A bookkeeping desk that shows its work.</h1>
      <div className="mt-6 space-y-4 text-lg">
        <p>
          BooksAgent is built for a business owner who invoices clients, a bookkeeper who looks after those books, and an admin who controls roles. The product name includes AI because categorization and duplicate detection are designed as jobs. Today those jobs are deterministic rules, not a remote model.
        </p>
        <p>
          Money is stored as integer cents. Invoice totals are computed on the server from quantity and unit amount. The browser can show a preview, and that preview is never the number that gets saved.
        </p>
        <p>
          When you save an invoice, the app enqueues an INVOICE_PROCESS job. The processor recomputes totals, reconciles status from payments, and, when the feature flag is on, compares the client, the total, and the issue date with other invoices inside a three-day window. An uncategorized expense can enqueue EXPENSE_CATEGORIZE, which files the vendor from a keyword map: software, travel, meals, rent, and utilities.
        </p>
        <p>
          There is no bank feed, no card checkout, and no outbound email service. Notifications stay inside the app. Pricing plans are published so a firm can see the intended packaging, and a profile can record a plan, but choosing a plan does not charge anyone.
        </p>
        <p>
          The job table is the seam for a later model. A worker can replace the rule functions without changing how invoices and expenses enqueue work, and an admin can still run the queue from the desk or with npm run jobs.
        </p>
      </div>
    </article>
  );
}
