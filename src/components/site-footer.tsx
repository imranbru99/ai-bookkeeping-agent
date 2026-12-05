import Link from "next/link";

export function SiteFooter({ company, supportEmail }: { company: string; supportEmail: string }) {
  return (
    <footer className="site-footer mt-16 border-t">
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-10 sm:grid-cols-3">
        <div>
          <p className="font-serif text-2xl">{company}</p>
          <p className="mt-2 text-sm text-muted">Invoices, expenses, payments, and a monthly profit figure for small firms.</p>
        </div>
        <div>
          <p className="font-semibold">Product</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li><Link href="/features">Features</Link></li>
            <li><Link href="/pricing">Pricing</Link></li>
            <li><Link href="/blog">Blog</Link></li>
          </ul>
        </div>
        <div>
          <p className="font-semibold">Policies</p>
          <ul className="mt-2 space-y-1 text-sm">
            <li><Link href="/privacy">Privacy</Link></li>
            <li><Link href="/terms">Terms</Link></li>
            <li><Link href="/contact">Contact {supportEmail}</Link></li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
