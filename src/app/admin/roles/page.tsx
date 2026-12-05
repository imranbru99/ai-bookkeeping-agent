import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { listRoles } from "@/lib/admin";
import { requirePermission, requireUser } from "@/lib/guards";
import { PageHeader } from "@/components/ui";
import { StatefulForm, SubmitButton } from "@/components/forms";
import { rolePermissionsAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Roles" };

export default async function RolesPage() {
  const actor = await requireUser();
  requirePermission(actor, "admin.access");
  const [roles, permissions] = await Promise.all([listRoles(actor), prisma.permission.findMany({ orderBy: { key: "asc" } })]);
  const editable = actor.role === "ADMIN" && actor.permissions.includes("roles.write");
  return (
    <div>
      <PageHeader title="Roles and permissions" description="Permissions are stored in the database and checked on every write. Staff cannot edit this matrix, change roles, or delete users." />
      <div className="grid gap-4">
        {roles.map((role) => {
          const selected = new Set(role.permissions.map((row) => row.permissionId));
          return (
            <StatefulForm key={role.id} action={rolePermissionsAction} className="card">
              <input type="hidden" name="roleId" value={role.id} />
              <h2 className="text-2xl">{role.name}</h2>
              <p className="text-sm text-muted">{role.description} · {role._count.users} people</p>
              <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                {permissions.map((permission) => (
                  <li key={permission.id}>
                    <label className="flex gap-2 text-sm">
                      <input type="checkbox" name="permissionId" value={permission.id} defaultChecked={selected.has(permission.id)} disabled={!editable} />
                      <span><strong>{permission.key}</strong><br />{permission.description}</span>
                    </label>
                  </li>
                ))}
              </ul>
              {editable ? <div className="mt-4"><SubmitButton>Save {role.name}</SubmitButton></div> : null}
            </StatefulForm>
          );
        })}
      </div>
    </div>
  );
}
