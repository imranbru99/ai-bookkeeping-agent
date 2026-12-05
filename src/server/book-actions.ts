"use server";

import { redirect } from "next/navigation";
import { AppError } from "@/lib/errors";
import type { ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/guards";
import { assertPerm, type CurrentUser } from "@/lib/permissions";
import { parseDateInput, parseDollarsToCents, parsePercentToBps, parseQtyToHundredths, validatePassword } from "@/lib/parse";
import { safeNext } from "@/lib/site";
import { readUpload } from "@/lib/files";
import { enqueueJob, processPendingJobs } from "@/lib/jobs";
import { writeAudit } from "@/lib/audit";
import {
  changePassword,
  createClient,
  createExpense,
  createInvoice,
  deleteClient,
  deleteExpense,
  deleteInvoice,
  deletePayment,
  getInvoice,
  markAllOwnNotifications,
  markOwnNotification,
  recordPayment,
  setInvoiceStatus,
  updateClient,
  updateExpense,
  updateInvoice,
  updateProfile,
  type DataScope,
  type InvoiceWriteInput,
  type LineInput,
} from "@/lib/books";

function fail(error: unknown): ActionState {
  if (error instanceof AppError) return { error: error.message };
  throw error;
}

function scopeFrom(actor: CurrentUser, requested: FormDataEntryValue | null): DataScope {
  if (requested === "all" && (actor.role === "ADMIN" || actor.role === "STAFF")) return "all";
  return "own";
}

function readLines(formData: FormData): LineInput[] {
  const raw = String(formData.get("linesJson") || "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new AppError("Line items could not be read. Add a description, quantity, and unit amount.");
  }
  if (!Array.isArray(parsed) || parsed.length === 0) throw new AppError("Add at least one line item.");
  return parsed.map((row) => {
    if (!row || typeof row !== "object") throw new AppError("A line item is invalid.");
    const record = row as Record<string, unknown>;
    const qty = parseQtyToHundredths(String(record.qty ?? ""));
    const unit = parseDollarsToCents(String(record.unit ?? ""));
    if (qty === null) throw new AppError("Quantity must be a positive number with up to 2 decimals.");
    if (unit === null) throw new AppError("Unit amount must be a dollar value from 0.00 to 1000000.00.");
    return { description: String(record.description ?? ""), qtyHundredths: qty, unitAmountCents: unit };
  });
}

function readInvoice(formData: FormData, userId: string): InvoiceWriteInput {
  const issueDate = parseDateInput(String(formData.get("issueDate") || ""));
  const dueDate = parseDateInput(String(formData.get("dueDate") || ""));
  const taxRateBps = parsePercentToBps(String(formData.get("taxPercent") ?? "0"));
  if (!issueDate || !dueDate) throw new AppError("Enter the issue date and due date.");
  if (taxRateBps === null) throw new AppError("Tax rate must be a percent from 0 to 100, with up to 2 decimals.");
  return {
    userId,
    clientId: String(formData.get("clientId") || ""),
    issueDate,
    dueDate,
    taxRateBps,
    notes: String(formData.get("notes") || ""),
    lines: readLines(formData),
  };
}

function expenseInput(formData: FormData) {
  const amountCents = parseDollarsToCents(String(formData.get("amount") || ""));
  const date = parseDateInput(String(formData.get("date") || ""));
  if (amountCents === null || amountCents <= 0) throw new AppError("Enter an amount from 0.01 to 1000000.00.");
  if (!date) throw new AppError("Enter the expense date.");
  return {
    vendor: String(formData.get("vendor") || ""),
    amountCents,
    categoryId: String(formData.get("categoryId") || ""),
    date,
    receiptNote: String(formData.get("receiptNote") || ""),
    status: String(formData.get("status") || "recorded"),
  };
}

export async function createOwnClientAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const client = await createClient(actor, {
      userId: actor.id,
      name: String(formData.get("name") || ""),
      email: String(formData.get("email") || ""),
      company: String(formData.get("company") || ""),
      address: String(formData.get("address") || ""),
    });
    redirect(`/clients/${client.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function createAdminClientAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const client = await createClient(actor, {
      userId: String(formData.get("userId") || ""),
      name: String(formData.get("name") || ""),
      email: String(formData.get("email") || ""),
      company: String(formData.get("company") || ""),
      address: String(formData.get("address") || ""),
    });
    redirect(`/admin/clients/${client.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function updateClientAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const scope = scopeFrom(actor, formData.get("scope"));
  const id = String(formData.get("id") || "");
  try {
    await updateClient(actor, id, scope, {
      name: String(formData.get("name") || ""),
      email: String(formData.get("email") || ""),
      company: String(formData.get("company") || ""),
      address: String(formData.get("address") || ""),
    });
    redirect(scope === "all" ? `/admin/clients/${id}` : `/clients/${id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function deleteClientAction(formData: FormData) {
  const actor = await requireUser();
  const scope = scopeFrom(actor, formData.get("scope"));
  const back = safeNext(formData.get("returnTo"), scope === "all" ? "/admin/clients" : "/clients");
  try {
    await deleteClient(actor, String(formData.get("id") || ""), scope);
  } catch (error) {
    if (error instanceof AppError) redirect(`${back}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(back);
}

export async function createOwnInvoiceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const invoice = await createInvoice(actor, readInvoice(formData, actor.id));
    redirect(`/invoices/${invoice.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function createAdminInvoiceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const invoice = await createInvoice(actor, readInvoice(formData, String(formData.get("userId") || "")));
    redirect(`/admin/invoices/${invoice.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function updateInvoiceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const scope = scopeFrom(actor, formData.get("scope"));
  const id = String(formData.get("id") || "");
  try {
    const existingUserId = String(formData.get("userId") || actor.id);
    await updateInvoice(actor, id, scope, readInvoice(formData, scope === "all" ? existingUserId : actor.id));
    redirect(scope === "all" ? `/admin/invoices/${id}` : `/invoices/${id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function invoiceStatusAction(formData: FormData) {
  const actor = await requireUser();
  const scope = scopeFrom(actor, formData.get("scope"));
  const id = String(formData.get("id") || "");
  const status = String(formData.get("status") || "");
  const back = safeNext(formData.get("returnTo"), scope === "all" ? `/admin/invoices/${id}` : `/invoices/${id}`);
  if (status !== "draft" && status !== "sent" && status !== "void") {
    redirect(`${back}?error=${encodeURIComponent("That status change is not available.")}`);
  }
  try {
    await setInvoiceStatus(actor, id, scope, status);
  } catch (error) {
    if (error instanceof AppError) redirect(`${back}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(back);
}

export async function deleteInvoiceAction(formData: FormData) {
  const actor = await requireUser();
  const scope = scopeFrom(actor, formData.get("scope"));
  const back = safeNext(formData.get("returnTo"), scope === "all" ? "/admin/invoices" : "/invoices");
  try {
    await deleteInvoice(actor, String(formData.get("id") || ""), scope);
  } catch (error) {
    if (error instanceof AppError) redirect(`${back}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(back);
}

export async function recordPaymentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const scope = scopeFrom(actor, formData.get("scope"));
  const invoiceId = String(formData.get("invoiceId") || "");
  const amountCents = parseDollarsToCents(String(formData.get("amount") || ""));
  const paidAt = parseDateInput(String(formData.get("paidAt") || ""));
  try {
    if (amountCents === null) throw new AppError("Enter the payment amount.");
    if (!paidAt) throw new AppError("Enter the payment date.");
    await recordPayment(actor, invoiceId, scope, {
      amountCents,
      paidAt,
      method: String(formData.get("method") || ""),
      note: String(formData.get("note") || ""),
    });
    redirect(scope === "all" ? `/admin/invoices/${invoiceId}` : `/invoices/${invoiceId}`);
  } catch (error) {
    return fail(error);
  }
}

export async function deletePaymentAction(formData: FormData) {
  const actor = await requireUser();
  const scope = scopeFrom(actor, formData.get("scope"));
  const back = safeNext(formData.get("returnTo"), "/invoices");
  try {
    await deletePayment(actor, String(formData.get("id") || ""), scope);
  } catch (error) {
    if (error instanceof AppError) redirect(`${back}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(back);
}

export async function createOwnExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const expense = await createExpense(actor, {
      userId: actor.id,
      ...expenseInput(formData),
      receipt: await readUpload(formData.get("receipt")),
    });
    redirect(`/expenses/${expense.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function createAdminExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const expense = await createExpense(actor, {
      userId: String(formData.get("userId") || ""),
      ...expenseInput(formData),
      receipt: await readUpload(formData.get("receipt")),
    });
    redirect(`/admin/expenses/${expense.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function updateExpenseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const scope = scopeFrom(actor, formData.get("scope"));
  const id = String(formData.get("id") || "");
  try {
    await updateExpense(actor, id, scope, { ...expenseInput(formData), receipt: await readUpload(formData.get("receipt")) });
    redirect(scope === "all" ? `/admin/expenses/${id}` : `/expenses/${id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function deleteExpenseAction(formData: FormData) {
  const actor = await requireUser();
  const scope = scopeFrom(actor, formData.get("scope"));
  const back = safeNext(formData.get("returnTo"), scope === "all" ? "/admin/expenses" : "/expenses");
  try {
    await deleteExpense(actor, String(formData.get("id") || ""), scope);
  } catch (error) {
    if (error instanceof AppError) redirect(`${back}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(back);
}

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    await updateProfile(actor, {
      name: String(formData.get("name") || ""),
      businessName: String(formData.get("businessName") || ""),
      planKey: String(formData.get("planKey") || ""),
    });
    return { success: "Profile saved." };
  } catch (error) {
    return fail(error);
  }
}

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const next = String(formData.get("nextPassword") || "");
  const confirm = String(formData.get("confirmPassword") || "");
  if (next !== confirm) return { error: "New password and confirmation do not match." };
  const problem = validatePassword(next);
  if (problem) return { error: problem };
  try {
    await changePassword(actor, String(formData.get("currentPassword") || ""), next);
    return { success: "Password updated." };
  } catch (error) {
    return fail(error);
  }
}

export async function markNotificationAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await markOwnNotification(actor, String(formData.get("id") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/notifications?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/notifications");
}

export async function markAllNotificationsAction() {
  const actor = await requireUser();
  await markAllOwnNotifications(actor);
  redirect("/notifications");
}

export async function queueInvoiceAction(formData: FormData) {
  const actor = await requireUser();
  const scope = scopeFrom(actor, formData.get("scope"));
  const id = String(formData.get("id") || "");
  const back = safeNext(formData.get("returnTo"), `/invoices/${id}`);
  try {
    assertPerm(actor, "invoices.write");
    const invoice = await getInvoice(actor, id, scope);
    await enqueueJob("INVOICE_PROCESS", { invoiceId: invoice.id });
    await writeAudit(actor.id, "invoice.queue", "Invoice", invoice.id, `Queued processing for ${invoice.number}.`);
  } catch (error) {
    if (error instanceof AppError) redirect(`${back}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(`${back}?success=${encodeURIComponent("Invoice processing was queued.")}`);
}

export async function runJobsAction(formData: FormData) {
  const actor = await requireUser();
  const back = safeNext(formData.get("returnTo"), "/admin/jobs");
  try {
    assertPerm(actor, "jobs.run");
    const results = await processPendingJobs(50);
    const failed = results.filter((job) => job.status === "failed").length;
    await writeAudit(actor.id, "jobs.run", "Job", "", `Processed ${results.length} job(s), ${failed} failed.`);
    redirect(`${back}?jobs=${results.length}&failed=${failed}`);
  } catch (error) {
    if (error instanceof AppError) redirect(`${back}?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
}
