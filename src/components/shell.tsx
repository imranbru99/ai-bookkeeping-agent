"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "@/server/auth-actions";
import { ThemeToggle } from "./forms";

const appLinks = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/clients", label: "Clients" },
  { href: "/invoices", label: "Invoices" },
  { href: "/expenses", label: "Expenses" },
  { href: "/reports", label: "Profit and loss" },
  { href: "/notifications", label: "Notifications" },
  { href: "/settings", label: "Settings" },
];

const adminLinks = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/roles", label: "Roles" },
  { href: "/admin/clients", label: "Clients" },
  { href: "/admin/invoices", label: "Invoices" },
  { href: "/admin/expenses", label: "Expenses" },
  { href: "/admin/payments", label: "Payments" },
  { href: "/admin/categories", label: "Categories" },
  { href: "/admin/blog", label: "Blog" },
  { href: "/admin/messages", label: "Messages" },
  { href: "/admin/testimonials", label: "Testimonials" },
  { href: "/admin/pricing", label: "Pricing" },
  { href: "/admin/notifications", label: "Notifications" },
  { href: "/admin/media", label: "Files" },
  { href: "/admin/jobs", label: "Jobs" },
  { href: "/admin/audit", label: "Audit" },
  { href: "/admin/settings", label: "Settings" },
];

export function AppShell({
  variant,
  user,
  unread,
  showAdmin,
  children,
}: {
  variant: "app" | "admin";
  user: { name: string; email: string; role: string };
  unread: number;
  showAdmin: boolean;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const links = variant === "admin" ? adminLinks : appLinks;
  return (
    <div className="min-h-screen md:grid md:grid-cols-[240px_1fr]">
      <aside className={`${open ? "block" : "hidden"} border-b bg-elev md:block md:border-b-0 md:border-r`}>
        <div className="flex items-center justify-between px-4 py-4">
          <Link href={variant === "admin" ? "/admin" : "/dashboard"} className="font-serif text-2xl no-underline">
            BooksAgent
          </Link>
        </div>
        <nav aria-label={variant === "admin" ? "Admin" : "Ledger"} className="px-3 pb-6">
          <ul className="space-y-1">
            {links.map((link) => {
              const active = link.href === "/admin" ? pathname === "/admin" : pathname === link.href || pathname.startsWith(`${link.href}/`);
              return (
                <li key={link.href}>
                  <Link className="nav-link" href={link.href} aria-current={active ? "page" : undefined}>
                    {link.label}
                    {link.href === "/notifications" && unread > 0 ? ` (${unread})` : ""}
                  </Link>
                </li>
              );
            })}
          </ul>
          <div className="mt-6 grid gap-2 px-2">
            {variant === "admin" ? <Link className="btn-ghost" href="/dashboard">Back to ledger</Link> : null}
            {variant === "app" && showAdmin ? <Link className="btn-ghost" href="/admin">Admin desk</Link> : null}
            <Link className="nav-link" href="/">Public site</Link>
          </div>
        </nav>
      </aside>
      <div>
        <div className="flex items-center justify-between gap-3 border-b bg-elev px-4 py-3">
          <button className="btn-quiet md:hidden" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
            Menu
          </button>
          <p className="text-sm text-muted">
            <span className="font-semibold text-ink">{user.name}</span> · {user.role}
          </p>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <form action={logoutAction}>
              <button className="btn-quiet" type="submit">Log out</button>
            </form>
          </div>
        </div>
        <main id="main" className="mx-auto max-w-6xl px-4 py-6">{children}</main>
      </div>
    </div>
  );
}
