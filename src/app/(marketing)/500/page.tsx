import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Server error", robots: { index: false, follow: false } };

export default function ServerErrorPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <p className="text-sm font-semibold uppercase tracking-wide text-copper">500</p>
      <h1 className="mt-2 text-4xl">The server could not finish that request.</h1>
      <p className="mt-3 text-muted">If a page throws, the application error screen offers a retry. This page is the public explanation of that failure.</p>
      <Link className="btn mt-6" href="/">Back home</Link>
    </div>
  );
}
