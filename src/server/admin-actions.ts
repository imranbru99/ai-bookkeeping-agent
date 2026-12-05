"use server";

import { redirect } from "next/navigation";
import { AppError } from "@/lib/errors";
import type { ActionState } from "@/lib/action-state";
import { requireUser } from "@/lib/guards";
import { parseDollarsToCents, parsePercentToBps, slugify } from "@/lib/parse";
import { safeNext } from "@/lib/site";
import { readUpload } from "@/lib/files";
import {
  createAdminNotification,
  createManagedUser,
  deleteBlog,
  deleteCategory,
  deleteManagedUser,
  deleteMedia,
  deleteMessage,
  deleteNotification,
  deletePlan,
  deleteTestimonial,
  replaceRolePermissions,
  retryJob,
  saveBlog,
  saveCategory,
  savePlan,
  saveTestimonial,
  saveWorkspaceSettings,
  setMessageStatus,
  updateManagedUser,
  uploadMedia,
} from "@/lib/admin";

function fail(error: unknown): ActionState {
  if (error instanceof AppError) return { error: error.message };
  throw error;
}

function back(formData: FormData, fallback: string) {
  return safeNext(formData.get("returnTo"), fallback);
}

export async function createUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const user = await createManagedUser(actor, {
      name: String(formData.get("name") || ""),
      email: String(formData.get("email") || ""),
      password: String(formData.get("password") || ""),
      businessName: String(formData.get("businessName") || ""),
      roleId: String(formData.get("roleId") || ""),
      planKey: String(formData.get("planKey") || "solo"),
    });
    redirect(`/admin/users/${user.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function updateUserAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const id = String(formData.get("id") || "");
  try {
    await updateManagedUser(actor, id, {
      name: String(formData.get("name") || ""),
      businessName: String(formData.get("businessName") || ""),
      roleId: String(formData.get("roleId") || ""),
      planKey: String(formData.get("planKey") || ""),
    });
    redirect(`/admin/users/${id}?success=${encodeURIComponent("User saved. If the role changed, ask them to sign in again.")}`);
  } catch (error) {
    return fail(error);
  }
}

export async function deleteUserAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteManagedUser(actor, String(formData.get("id") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/admin/users?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/users");
}

export async function rolePermissionsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const roleId = String(formData.get("roleId") || "");
  try {
    await replaceRolePermissions(actor, roleId, formData.getAll("permissionId").map(String));
    return { success: "Permissions saved. People already signed in keep their session until they sign in again, but server checks use the new permissions immediately." };
  } catch (error) {
    return fail(error);
  }
}

export async function saveCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const id = String(formData.get("id") || "");
    await saveCategory(actor, {
      id: id || undefined,
      name: String(formData.get("name") || ""),
      keywords: String(formData.get("keywords") || ""),
    });
    redirect("/admin/categories");
  } catch (error) {
    return fail(error);
  }
}

export async function deleteCategoryAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteCategory(actor, String(formData.get("id") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/admin/categories?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/categories");
}

export async function saveBlogAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const id = String(formData.get("id") || "");
  const title = String(formData.get("title") || "");
  const slugInput = String(formData.get("slug") || "");
  try {
    const post = await saveBlog(actor, {
      id: id || undefined,
      title,
      slug: slugInput || slugify(title),
      excerpt: String(formData.get("excerpt") || ""),
      content: String(formData.get("content") || ""),
      published: formData.get("published") === "on",
    });
    redirect(`/admin/blog/${post.id}`);
  } catch (error) {
    return fail(error);
  }
}

export async function deleteBlogAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteBlog(actor, String(formData.get("id") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/admin/blog?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/blog");
}

export async function saveTestimonialAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const id = String(formData.get("id") || "");
  const sortOrder = Number(formData.get("sortOrder") || "0");
  try {
    await saveTestimonial(actor, {
      id: id || undefined,
      quote: String(formData.get("quote") || ""),
      author: String(formData.get("author") || ""),
      role: String(formData.get("role") || ""),
      company: String(formData.get("company") || ""),
      published: formData.get("published") === "on",
      sortOrder: Number.isInteger(sortOrder) ? sortOrder : -1,
    });
    redirect("/admin/testimonials");
  } catch (error) {
    return fail(error);
  }
}

export async function deleteTestimonialAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteTestimonial(actor, String(formData.get("id") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/admin/testimonials?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/testimonials");
}

export async function savePlanAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const id = String(formData.get("id") || "");
  const price = parseDollarsToCents(String(formData.get("price") || ""));
  const sortOrder = Number(formData.get("sortOrder") || "0");
  try {
    if (price === null) throw new AppError("Enter the monthly price.");
    await savePlan(actor, {
      id: id || undefined,
      key: String(formData.get("key") || ""),
      name: String(formData.get("name") || ""),
      priceCents: price,
      description: String(formData.get("description") || ""),
      features: String(formData.get("features") || ""),
      highlighted: formData.get("highlighted") === "on",
      sortOrder: Number.isInteger(sortOrder) ? sortOrder : 0,
    });
    redirect("/admin/pricing");
  } catch (error) {
    return fail(error);
  }
}

export async function deletePlanAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deletePlan(actor, String(formData.get("id") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/admin/pricing?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/pricing");
}

export async function saveSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  const tax = parsePercentToBps(String(formData.get("defaultTax") || "0"));
  try {
    if (tax === null) throw new AppError("Default tax must be a percent from 0 to 100.");
    await saveWorkspaceSettings(actor, {
      companyName: String(formData.get("companyName") || ""),
      supportEmail: String(formData.get("supportEmail") || ""),
      autoCategorizeEnabled: formData.get("autoCategorizeEnabled") === "on",
      duplicateDetectEnabled: formData.get("duplicateDetectEnabled") === "on",
      defaultTaxRateBps: tax,
    });
    return { success: "Settings saved. New invoices and expenses pick up the flags the next time a job runs." };
  } catch (error) {
    return fail(error);
  }
}

export async function createNotificationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    await createAdminNotification(actor, {
      userId: String(formData.get("userId") || ""),
      title: String(formData.get("title") || ""),
      body: String(formData.get("body") || ""),
      href: String(formData.get("href") || ""),
    });
    redirect("/admin/notifications");
  } catch (error) {
    return fail(error);
  }
}

export async function deleteNotificationAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteNotification(actor, String(formData.get("id") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/admin/notifications?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/notifications");
}

export async function messageStatusAction(formData: FormData) {
  const actor = await requireUser();
  const id = String(formData.get("id") || "");
  try {
    await setMessageStatus(actor, id, String(formData.get("status") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/admin/messages?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect(back(formData, "/admin/messages"));
}

export async function deleteMessageAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteMessage(actor, String(formData.get("id") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/admin/messages?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/messages");
}

export async function uploadMediaAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireUser();
  try {
    const file = await readUpload(formData.get("file"));
    if (!file) throw new AppError("Choose a file.");
    await uploadMedia(actor, String(formData.get("userId") || actor.id), file);
    redirect("/admin/media");
  } catch (error) {
    return fail(error);
  }
}

export async function deleteMediaAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await deleteMedia(actor, String(formData.get("id") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/admin/media?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/media");
}

export async function retryJobAction(formData: FormData) {
  const actor = await requireUser();
  try {
    await retryJob(actor, String(formData.get("id") || ""));
  } catch (error) {
    if (error instanceof AppError) redirect(`/admin/jobs?error=${encodeURIComponent(error.message)}`);
    throw error;
  }
  redirect("/admin/jobs?success=Job%20requeued.");
}
