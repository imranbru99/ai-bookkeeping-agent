import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { ConfirmSubmit } from "@/components/forms";
import { deleteMessageAction, messageStatusAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Messages" };

export default async function MessagesPage() {
  const actor = await requireUser();
  requirePermission(actor, "contacts.read");
  const messages = await prisma.contactMessage.findMany({ orderBy: { createdAt: "desc" }, take: 100 });
  const canWrite = actor.permissions.includes("contacts.write");
  return (
    <div>
      <PageHeader title="Contact messages" description="The public contact form writes here. Nothing is emailed." />
      <div className="grid gap-4">
        {messages.map((message) => (
          <article key={message.id} className="card">
            <p className="text-sm text-muted">{formatDateTime(message.createdAt)} · {message.status} · {message.topic}</p>
            <h2 className="text-2xl">{message.name}</h2>
            <p>{message.email}{message.company ? ` · ${message.company}` : ""}</p>
            <p className="mt-3 whitespace-pre-wrap">{message.message}</p>
            {canWrite ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {["new", "read", "archived"].map((status) => (
                  <form key={status} action={messageStatusAction}>
                    <input type="hidden" name="id" value={message.id} />
                    <input type="hidden" name="status" value={status} />
                    <input type="hidden" name="returnTo" value="/admin/messages" />
                    <button className="btn-quiet" type="submit">Mark {status}</button>
                  </form>
                ))}
                <form action={deleteMessageAction}>
                  <input type="hidden" name="id" value={message.id} />
                  <ConfirmSubmit label="Delete" message="Delete this message?" />
                </form>
              </div>
            ) : null}
          </article>
        ))}
        {messages.length === 0 ? <p>No messages yet.</p> : null}
      </div>
    </div>
  );
}
