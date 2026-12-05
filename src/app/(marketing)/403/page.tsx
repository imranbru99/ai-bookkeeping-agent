import Link from "next/link";
import type { Metadata } from "next";

export const metadata: Metadata = { title: "Forbidden", robots: { index: false, follow: false } };

export default function ForbiddenPage() {
  return (
    <div className="mx-auto max-w-xl px-4 py-20">
      <p className="text-sm font-semibold uppercase tracking-wide text-copper">403</p>
      <h1 className="mt-2 text-4xl">You do not have access to that desk.</h1>
      <p className="mt-3 text-muted">Your role does not include this page. An admin can change permissions, and you may need to sign in again after a role change.</p>
      <div className="mt-6 flex gap-3">
        <Link className="btn" href="/dashboard">Ledger</Link>
        <Link className="btn-ghost" href="/">Home</Link>
      </div>
    </div>
  );
}
