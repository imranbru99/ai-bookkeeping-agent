import Link from "next/link";
import { formatMoney } from "@/lib/money";
import { INVOICE_STATUS_LABEL } from "@/lib/site";

export function PageHeader({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow ? <p className="text-sm font-semibold uppercase tracking-wide text-copper">{eyebrow}</p> : null}
        <h1 className="mt-1 text-3xl text-ink sm:text-4xl">{title}</h1>
        {description ? <p className="mt-2 text-muted">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function QueryBanner({
  error,
  success,
  jobs,
  failed,
}: {
  error?: string;
  success?: string;
  jobs?: string;
  failed?: string;
}) {
  return (
    <>
      {error ? <p role="alert" className="alert alert-danger">{error.slice(0, 240)}</p> : null}
      {success ? <p role="status" className="alert alert-good">{success.slice(0, 240)}</p> : null}
      {jobs ? (
        <p role="status" className="alert alert-good">
          Processed {jobs} queued job{jobs === "1" ? "" : "s"}
          {failed && failed !== "0" ? `, ${failed} failed` : ""}.
        </p>
      ) : null}
    </>
  );
}

export function EmptyState({ title, body, href, label }: { title: string; body: string; href?: string; label?: string }) {
  return (
    <div className="card">
      <h2 className="text-2xl">{title}</h2>
      <p className="mt-2 text-muted">{body}</p>
      {href && label ? <Link className="btn mt-4" href={href}>{label}</Link> : null}
    </div>
  );
}

export function Pager({
  page,
  pages,
  path,
  params,
}: {
  page: number;
  pages: number;
  path: string;
  params?: Record<string, string | undefined>;
}) {
  if (pages <= 1) return null;
  function href(nextPage: number) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries(params || {})) {
      if (value) query.set(key, value);
    }
    query.set("page", String(nextPage));
    return `${path}?${query.toString()}`;
  }
  return (
    <nav className="pager" aria-label="Pagination">
      {page > 1 ? <Link href={href(page - 1)}>Previous</Link> : <span className="text-muted">Previous</span>}
      <span>
        Page {page} of {pages}
      </span>
      {page < pages ? <Link href={href(page + 1)}>Next</Link> : <span className="text-muted">Next</span>}
    </nav>
  );
}

export function StatusBadge({ status }: { status: string }) {
  const label = INVOICE_STATUS_LABEL[status] || status.charAt(0).toUpperCase() + status.slice(1);
  return <span className={`badge badge-${status}`}>{label}</span>;
}

export function Money({ cents, className = "" }: { cents: number; className?: string }) {
  return <span className={`num ${className}`}>{formatMoney(cents)}</span>;
}
