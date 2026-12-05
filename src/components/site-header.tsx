"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logoutAction } from "@/server/auth-actions";
import { ThemeToggle } from "./forms";

const links = [
  { href: "/about", label: "About" },
  { href: "/features", label: "Features" },
  { href: "/pricing", label: "Pricing" },
  { href: "/blog", label: "Blog" },
  { href: "/contact", label: "Contact" },
];

export function SiteHeader({
  user,
}: {
  user: { name: string; role: string; permissions: string[] } | null;
}) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header border-b bg-elev/90">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="font-serif text-2xl no-underline">
          BooksAgent
        </Link>
        <button className="btn-quiet sm:hidden" type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
          Menu
        </button>
        <nav aria-label="Primary" className={`${open ? "block" : "hidden"} absolute left-0 right-0 top-16 z-20 border-b bg-elev p-4 sm:static sm:block sm:border-0 sm:bg-transparent sm:p-0`}>
          <ul className="flex flex-col gap-1 sm:flex-row sm:items-center">
            {links.map((link) => (
              <li key={link.href}>
                <Link className="nav-link" href={link.href} aria-current={pathname === link.href ? "page" : undefined}>
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {user ? (
            <>
              <Link className="btn" href="/dashboard">Ledger</Link>
              {user.permissions.includes("admin.access") ? <Link className="btn-ghost hidden sm:inline-flex" href="/admin">Admin</Link> : null}
              <form action={logoutAction}>
                <button className="btn-quiet" type="submit">Log out</button>
              </form>
            </>
          ) : (
            <>
              <Link className="btn-quiet" href="/login">Log in</Link>
              <Link className="btn" href="/register">Create account</Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
