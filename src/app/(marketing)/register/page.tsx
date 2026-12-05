import Link from "next/link";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { RegisterForm } from "@/components/forms";
import { getCurrentUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Create account", robots: { index: false, follow: false } };

export default async function RegisterPage() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <h1 className="text-4xl">Create a ledger</h1>
      <p className="mt-2 text-muted">New accounts receive the user role. An admin can later grant staff access.</p>
      <div className="card mt-6">
        <RegisterForm />
      </div>
      <p className="mt-4 text-sm">Already registered? <Link href="/login">Log in</Link></p>
    </div>
  );
}
