"use client";

import Link from "next/link";

export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-24">
      <p className="text-sm font-semibold uppercase tracking-wide text-copper">500</p>
      <h1 className="mt-2 text-4xl">The page could not be completed.</h1>
      <p className="mt-3 text-muted">The request failed before a ledger response was ready. You can retry, or return home.</p>
      <div className="mt-6 flex gap-3">
        <button className="btn" type="button" onClick={() => reset()}>Try again</button>
        <Link className="btn-ghost" href="/">Home</Link>
      </div>
    </div>
  );
}
