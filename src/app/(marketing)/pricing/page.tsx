import Link from "next/link";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { formatMoney } from "@/lib/money";

export const metadata: Metadata = {
  title: "Pricing",
  description: "Solo, Studio, and Firm plans for BooksAgent. Plans are recorded on the profile and are not billed.",
};

export default async function PricingPage() {
  const plans = await prisma.pricingPlan.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <div className="mx-auto max-w-5xl px-4 py-14">
      <h1 className="text-4xl">Three ways to keep the books</h1>
      <p className="mt-3 max-w-2xl text-muted">
        Prices are monthly list prices stored with the plans. This demo does not connect a payment processor, so selecting a plan on your profile does not charge a card and does not lock features.
      </p>
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {plans.map((plan) => (
          <article key={plan.id} className={`card flex flex-col ${plan.highlighted ? "ring-2 ring-pine" : ""}`}>
            <h2 className="text-2xl">{plan.name}</h2>
            <p className="metric mt-2">{formatMoney(plan.priceCents)}<span className="text-base text-muted"> / month</span></p>
            <p className="mt-2 text-muted">{plan.description}</p>
            <ul className="mt-4 space-y-2 text-sm">
              {plan.features.split("\n").filter(Boolean).map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <Link className="btn mt-6" href="/register">Start on {plan.name}</Link>
          </article>
        ))}
      </div>
    </div>
  );
}
