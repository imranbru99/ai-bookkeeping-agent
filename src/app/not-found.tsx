import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24">
      <p className="text-sm font-semibold uppercase tracking-wide text-copper">404</p>
      <h1 className="mt-2 text-4xl">That page is not in the ledger.</h1>
      <p className="mt-3 text-muted">The address does not match a public page, an invoice, or an admin screen.</p>
      <div className="mt-6 flex gap-3">
        <Link className="btn" href="/">Home</Link>
        <Link className="btn-ghost" href="/dashboard">Ledger</Link>
      </div>
    </div>
  );
}
