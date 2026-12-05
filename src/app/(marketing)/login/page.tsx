import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { LoginForm } from "@/components/forms";
import { getCurrentUser } from "@/lib/auth";
import { safeNext } from "@/lib/site";

export const metadata: Metadata = { title: "Log in", robots: { index: false, follow: false } };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const user = await getCurrentUser();
  const { next } = await searchParams;
  const destination = safeNext(next, "/dashboard");
  if (user) redirect(destination);
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <h1 className="text-4xl">Log in</h1>
      <p className="mt-2 text-muted">Use the email and password for your ledger.</p>
      <div className="card mt-6">
        <LoginForm next={destination} />
      </div>
      <p className="mt-4 text-sm">New here? <Link href="/register">Create an account</Link></p>
    </div>
  );
}
