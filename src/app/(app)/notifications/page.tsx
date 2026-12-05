import Link from "next/link";
import type { Metadata } from "next";
import { listOwnNotifications } from "@/lib/books";
import { requirePermission, requireUser } from "@/lib/guards";
import { formatDateTime } from "@/lib/format";
import { PageHeader, QueryBanner } from "@/components/ui";
import { SubmitButton } from "@/components/forms";
import { markAllNotificationsAction, markNotificationAction } from "@/server/book-actions";

export const metadata: Metadata = { title: "Notifications" };

export default async function NotificationsPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const user = await requireUser();
  requirePermission(user, "notifications.read");
  const query = await searchParams;
  const rows = await listOwnNotifications(user);
  return (
    <div>
      <PageHeader
        title="Notifications"
        description="Duplicate warnings, payments, and category assignments land here."
        action={
          <form action={markAllNotificationsAction}>
            <SubmitButton className="btn-ghost">Mark all read</SubmitButton>
          </form>
        }
      />
      <QueryBanner error={query.error} />
      {rows.length === 0 ? <p className="text-muted">No notifications yet.</p> : (
        <ul className="space-y-3">
          {rows.map((row) => (
            <li key={row.id} className="card">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className="text-xl">{row.title}</h2>
                  <p className="text-sm text-muted">{formatDateTime(row.createdAt)} · {row.read ? "Read" : "Unread"}</p>
                  <p className="mt-2">{row.body}</p>
                  {row.href ? <Link className="mt-2 inline-block" href={row.href}>Open</Link> : null}
                </div>
                {!row.read ? (
                  <form action={markNotificationAction}>
                    <input type="hidden" name="id" value={row.id} />
                    <button className="btn-quiet" type="submit">Mark read</button>
                  </form>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
