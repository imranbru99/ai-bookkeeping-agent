import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { createNotificationAction, deleteNotificationAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Notifications" };

export default async function AdminNotificationsPage() {
  const actor = await requireUser();
  requirePermission(actor, "admin.access");
  const [rows, users] = await Promise.all([
    prisma.notification.findMany({ include: { user: true }, orderBy: { createdAt: "desc" }, take: 80 }),
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true } }),
  ]);
  const canWrite = actor.permissions.includes("notifications.write");
  return (
    <div>
      <PageHeader title="Notifications" description="In-app notices for a specific user." />
      {canWrite ? (
        <StatefulForm action={createNotificationAction} className="card mb-6 grid gap-3">
          <label className="label">User
            <select className="select" name="userId">{users.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}</select>
          </label>
          <label className="label">Title<input className="input" name="title" required /></label>
          <label className="label">Body<textarea className="textarea" name="body" required /></label>
          <label className="label">Link<input className="input" name="href" placeholder="/invoices" /></label>
          <SubmitButton>Send notification</SubmitButton>
        </StatefulForm>
      ) : null}
      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.id} className="card">
            <p className="text-sm text-muted">{formatDateTime(row.createdAt)} · {row.user.email} · {row.read ? "Read" : "Unread"}</p>
            <h2 className="text-xl">{row.title}</h2>
            <p>{row.body}</p>
            {canWrite ? (
              <form action={deleteNotificationAction} className="mt-3">
                <input type="hidden" name="id" value={row.id} />
                <ConfirmSubmit label="Delete" message="Delete this notification?" />
              </form>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
