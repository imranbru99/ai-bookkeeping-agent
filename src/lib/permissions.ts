import { AppError } from "./errors";

export const PERMISSIONS = [
  ["dashboard.view", "View the ledger dashboard"],
  ["clients.read", "View clients"],
  ["clients.write", "Create and edit clients"],
  ["invoices.read", "View invoices"],
  ["invoices.write", "Create and edit invoices"],
  ["expenses.read", "View expenses"],
  ["expenses.write", "Create and edit expenses"],
  ["payments.write", "Record and remove payments"],
  ["reports.read", "View profit and loss"],
  ["profile.write", "Update profile and password"],
  ["notifications.read", "View notifications"],
  ["admin.access", "Open the admin desk"],
  ["users.read", "View users"],
  ["users.write", "Create and edit users"],
  ["users.delete", "Delete users"],
  ["users.roles", "Change user roles"],
  ["roles.write", "Edit role permissions"],
  ["audit.read", "View the audit log"],
  ["jobs.read", "View the job queue"],
  ["jobs.run", "Run queued jobs"],
  ["settings.write", "Change workspace settings"],
  ["blog.write", "Publish and edit blog posts"],
  ["notifications.write", "Create and delete notifications"],
  ["media.write", "Upload and delete files"],
  ["contacts.read", "Read contact messages"],
  ["contacts.write", "Update contact messages"],
  ["export.csv", "Export invoices and expenses"],
  ["catalog.write", "Edit categories, testimonials, and plans"],
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number][0];

export const USER_PERMISSION_KEYS: PermissionKey[] = [
  "dashboard.view",
  "clients.read",
  "clients.write",
  "invoices.read",
  "invoices.write",
  "expenses.read",
  "expenses.write",
  "payments.write",
  "reports.read",
  "profile.write",
  "notifications.read",
];

const STAFF_EXCLUDED = new Set<PermissionKey>(["users.delete", "users.roles", "roles.write"]);

export function keysForRole(role: "ADMIN" | "STAFF" | "USER"): PermissionKey[] {
  const all = PERMISSIONS.map(([key]) => key);
  if (role === "ADMIN") return [...all];
  if (role === "STAFF") return all.filter((key) => !STAFF_EXCLUDED.has(key));
  return [...USER_PERMISSION_KEYS];
}

export type CurrentUser = {
  id: string;
  email: string;
  name: string;
  businessName: string;
  planKey: string;
  role: string;
  permissions: string[];
};

export function can(user: CurrentUser, key: string) {
  return user.permissions.includes(key);
}

export function assertPerm(user: CurrentUser, key: string) {
  if (!can(user, key)) {
    throw new AppError("You do not have permission to do that.", "FORBIDDEN");
  }
}

export function assertAdminRole(user: CurrentUser, message: string) {
  if (user.role !== "ADMIN") {
    throw new AppError(message, "FORBIDDEN");
  }
}
