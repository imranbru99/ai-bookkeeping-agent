import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { requirePermission, requireUser } from "@/lib/guards";
import { formatDateTime } from "@/lib/format";
import { PageHeader } from "@/components/ui";
import { ConfirmSubmit, StatefulForm, SubmitButton } from "@/components/forms";
import { deleteMediaAction, uploadMediaAction } from "@/server/admin-actions";

export const metadata: Metadata = { title: "Files" };

export default async function MediaPage() {
  const actor = await requireUser();
  requirePermission(actor, "admin.access");
  const [assets, users] = await Promise.all([
    prisma.mediaAsset.findMany({ include: { user: true, _count: { select: { expenses: true } } }, orderBy: { createdAt: "desc" }, take: 100 }),
    prisma.user.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true, email: true } }),
  ]);
  const canWrite = actor.permissions.includes("media.write");
  return (
    <div>
      <PageHeader title="Files" description="Receipts and other uploads. Files live in public/uploads, so anyone with the URL can open them." />
      {canWrite ? (
        <StatefulForm action={uploadMediaAction} className="card mb-6 grid gap-3">
          <label className="label">Owner
            <select className="select" name="userId" defaultValue={actor.id}>{users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select>
          </label>
          <label className="label">File<input className="input" type="file" name="file" required accept="image/png,image/jpeg,image/webp,application/pdf,text/plain" /></label>
          <SubmitButton>Upload</SubmitButton>
        </StatefulForm>
      ) : null}
      <div className="table-wrap">
        <table>
          <thead><tr><th>File</th><th>Owner</th><th>Size</th><th>When</th><th></th></tr></thead>
          <tbody>
            {assets.map((asset) => (
              <tr key={asset.id}>
                <td><a href={asset.url}>{asset.fileName}</a><br /><span className="text-xs text-muted">{asset.mimeType} · {asset._count.expenses} expenses</span></td>
                <td>{asset.user.email}</td>
                <td className="num">{asset.byteSize}</td>
                <td>{formatDateTime(asset.createdAt)}</td>
                <td>
                  {canWrite ? (
                    <form action={deleteMediaAction}>
                      <input type="hidden" name="id" value={asset.id} />
                      <ConfirmSubmit label="Delete" message="Delete this file?" />
                    </form>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
