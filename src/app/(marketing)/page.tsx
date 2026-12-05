import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/money";
import { ledgerSnapshot } from "@/lib/metrics";
import { JsonLd } from "@/components/json-ld";
import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site";

export const metadata: Metadata = {
  title: "AI Bookkeeping & Invoice Processing Agent",
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

export default async function HomePage() {
  const [testimonials, plans, demoUser] = await Promise.all([
    prisma.testimonial.findMany({ where: { published: true }, orderBy: { sortOrder: "asc" } }),
    prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.user.findUnique({ where: { email: "user@booksagent.test" }, select: { id: true, businessName: true } }),
  ]);
  const snapshot = demoUser ? await ledgerSnapshot(demoUser.id) : null;
  const url = siteUrl().origin;
  return (
    <div>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "SoftwareApplication",
          name: SITE_NAME,
          applicationCategory: "BusinessApplication",
          operatingSystem: "Web",
          description: SITE_DESCRIPTION,
          offers: plans.map((plan) => ({
            "@type": "Offer",
            name: plan.name,
            price: (plan.priceCents / 100).toFixed(2),
            priceCurrency: "USD",
          })),
          url,
        }}
      />
      <section className="ruled border-b border-line">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-16 lg:grid-cols-[1.3fr_0.7fr] lg:py-24">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-copper">For freelancers and small firms</p>
            <h1 className="mt-3 max-w-xl text-5xl leading-tight sm:text-6xl">Invoices, expenses, and profit, kept in one ledger.</h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              BooksAgent is the AI Bookkeeping and Invoice Processing Agent for owners who send their own invoices and for bookkeepers who keep several ledgers. Payments update invoice status. A job queue flags duplicate invoices and files uncategorized expenses from vendor keywords.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link className="btn" href="/register">Open a ledger</Link>
              <Link className="btn-ghost" href="/features">See what it does</Link>
            </div>
          </div>
          <aside className="card self-end">
            <p className="text-sm font-semibold uppercase tracking-wide text-muted">
              {demoUser ? `${demoUser.businessName || "Demo ledger"} this month` : "Cash basis"}
            </p>
            {snapshot ? (
              <dl className="mt-4 space-y-3">
                <div className="flex items-baseline justify-between gap-4"><dt>Collected</dt><dd className="metric">{formatMoney(snapshot.paidThisMonthCents)}</dd></div>
                <div className="flex items-baseline justify-between gap-4"><dt>Expenses</dt><dd className="metric">{formatMoney(snapshot.expensesThisMonthCents)}</dd></div>
                <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3"><dt>Profit</dt><dd className="metric">{formatMoney(snapshot.paidThisMonthCents - snapshot.expensesThisMonthCents)}</dd></div>
              </dl>
            ) : (
              <p className="mt-4">Seed the database to see a live studio ledger here.</p>
            )}
            <p className="mt-4 text-sm text-muted">Collected is payments received this UTC month. Expenses are recorded costs dated this month. Profit is the difference. Your own dashboard uses the same definitions.</p>
          </aside>
        </div>
      </section>
      <section className="mx-auto grid max-w-6xl gap-4 px-4 py-14 sm:grid-cols-3">
        {[
          ["Send a real invoice", "Line items, tax in basis points, and a total computed in integer cents on the server."],
          ["Match the payment", "A partial payment moves the invoice to partial. The balance reaching zero marks it paid."],
          ["Read the month", "Profit and loss is cash collected minus expenses dated in the month, with the invoiced total beside it."],
        ].map(([title, body]) => (
          <article key={title} className="card">
            <h2 className="text-2xl">{title}</h2>
            <p className="mt-2 text-muted">{body}</p>
          </article>
        ))}
      </section>
      {testimonials.length > 0 ? (
        <section className="border-y border-line bg-elev">
          <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-3">
            {testimonials.map((item) => (
              <figure key={item.id}>
                <blockquote className="text-lg">“{item.quote}”</blockquote>
                <figcaption className="mt-3 text-sm text-muted">{item.author}, {item.role}, {item.company}</figcaption>
              </figure>
            ))}
          </div>
        </section>
      ) : null}
      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="flex items-end justify-between gap-4">
          <h2 className="text-3xl">Plans</h2>
          <Link href="/pricing">Compare pricing</Link>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {plans.map((plan) => (
            <article key={plan.id} className={`card ${plan.highlighted ? "ring-2 ring-pine" : ""}`}>
              <h3 className="text-2xl">{plan.name}</h3>
              <p className="metric mt-2">{formatMoney(plan.priceCents)}<span className="text-base text-muted"> / month</span></p>
              <p className="mt-2 text-sm text-muted">{plan.description}</p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
