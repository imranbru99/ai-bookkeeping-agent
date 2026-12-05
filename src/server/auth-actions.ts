"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { createSession, clearSession, hashPassword, rateLimit, verifyPassword } from "@/lib/auth";
import { writeAudit } from "@/lib/audit";
import { validatePassword } from "@/lib/parse";
import { safeNext } from "@/lib/site";
import type { ActionState } from "@/lib/action-state";

const registerSchema = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(80),
  email: z.string().trim().email("Enter a valid email.").max(160),
  password: z.string().min(8).max(72),
  businessName: z.string().trim().max(120),
});

async function clientIp() {
  const headerList = await headers();
  return headerList.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const next = safeNext(formData.get("next"), "/dashboard");
  if (!rateLimit(`login:${await clientIp()}:${email}`)) {
    return { error: "Too many attempts. Wait 15 minutes and try again." };
  }
  const user = await prisma.user.findUnique({ where: { email }, include: { role: true } });
  const ok = user ? await verifyPassword(password, user.passwordHash) : await verifyPassword(password, await dummyHash());
  if (!user || !ok) return { error: "Email or password is incorrect." };
  await createSession({ id: user.id, email: user.email, name: user.name, role: user.role.name });
  await writeAudit(user.id, "auth.login", "User", user.id, "Signed in.");
  redirect(next);
}

export async function registerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  if (String(formData.get("website") || "").trim()) {
    return { success: "Account created. You can open your ledger." };
  }
  if (!rateLimit(`register:${await clientIp()}`, 5)) {
    return { error: "Too many attempts. Wait 15 minutes and try again." };
  }
  const parsed = registerSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
    businessName: formData.get("businessName") || "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message || "Check the form and try again." };
  const passwordProblem = validatePassword(parsed.data.password);
  if (passwordProblem) return { error: passwordProblem };
  const email = parsed.data.email.toLowerCase();
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return { error: "That email is already registered." };
  const role = await prisma.role.findUnique({ where: { name: "USER" } });
  if (!role) return { error: "The workspace is not ready for new accounts yet." };
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email,
      businessName: parsed.data.businessName,
      passwordHash: await hashPassword(parsed.data.password),
      roleId: role.id,
      planKey: "solo",
    },
  });
  await createSession({ id: user.id, email: user.email, name: user.name, role: "USER" });
  await writeAudit(user.id, "auth.register", "User", user.id, "Created an account.");
  redirect("/dashboard");
}

export async function logoutAction() {
  const { getCurrentUser } = await import("@/lib/auth");
  const user = await getCurrentUser();
  if (user) await writeAudit(user.id, "auth.logout", "User", user.id, "Signed out.");
  await clearSession();
  redirect("/");
}

let cachedDummy: string | null = null;
async function dummyHash() {
  if (!cachedDummy) cachedDummy = await hashPassword("booksagent-timing-guard");
  return cachedDummy;
}
