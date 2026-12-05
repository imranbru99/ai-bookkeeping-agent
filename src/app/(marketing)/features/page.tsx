import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Features",
  description: "Clients, invoices, expenses, payments, profit and loss, roles, audit, and a local job queue.",
};

const features = [
  ["Dashboard", "Outstanding receivables, expenses this month, cash collected this month, and the count of overdue invoices."],
  ["Clients", "Name, email, company, and address. A client with invoices cannot be deleted until those invoices are gone."],
  ["Invoices", "Draft, sent, partial, paid, and void. Line quantity supports two decimals. Tax is a percent stored as basis points."],
  ["Payments", "Record a partial amount. The open balance is total minus payments. Overpayment is rejected. Status updates immediately and is checked again by the job."],
  ["Duplicate warning", "Same client, same total, issue dates within three days. Void invoices are ignored. The warning is a flag, not a block."],
  ["Expenses", "Vendor, amount, date, receipt note, optional file, and category. Uncategorized vendors are matched to keywords when the queue runs."],
  ["Profit and loss", "Cash basis for a chosen month: payments received minus recorded expenses, plus the invoiced total for context."],
  ["Roles", "Admin, staff, and user permissions live in the database. Staff cannot change roles or delete users."],
  ["Admin desk", "Charts, every entity, audit log, CSV export, feature flags, and a button that runs the same processor as npm run jobs."],
];

export default function FeaturesPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-14">
      <h1 className="text-4xl">What the ledger actually does</h1>
      <p className="mt-3 max-w-2xl text-muted">Each item below is implemented in this application. Nothing on this page is a placeholder for a screen that does not exist.</p>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {features.map(([title, body]) => (
          <article key={title} className="card">
            <h2 className="text-2xl">{title}</h2>
            <p className="mt-2 text-muted">{body}</p>
          </article>
        ))}
      </div>
    </div>
  );
}
