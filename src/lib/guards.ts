import { redirect } from "next/navigation";
import { getCurrentUser } from "./auth";
import type { CurrentUser } from "./permissions";

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export function requirePermission(user: CurrentUser, key: string) {
  if (!user.permissions.includes(key)) redirect("/403");
}
