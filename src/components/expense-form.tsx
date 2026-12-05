import { StatefulForm, SubmitButton } from "./forms";
import type { ActionState } from "@/lib/action-state";

export function ExpenseForm({
  action,
  scope,
  categories,
  users,
  submitLabel,
  initial,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  scope: "own" | "all";
  categories: { id: string; name: string }[];
  users?: { id: string; name: string; email: string }[];
  submitLabel: string;
  initial?: {
    id?: string;
    userId?: string;
    vendor?: string;
    amount?: string;
    categoryId?: string;
    date?: string;
    receiptNote?: string;
    status?: string;
  };
}) {
  return (
    <StatefulForm action={action} className="card grid gap-4">
      {initial?.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="scope" value={scope} />
      {users ? (
        <label className="label">Ledger owner
          <select className="select" name="userId" defaultValue={initial?.userId || users[0]?.id}>
            {users.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}
          </select>
        </label>
      ) : null}
      <label className="label">Vendor<input className="input" name="vendor" defaultValue={initial?.vendor || ""} required /></label>
      <label className="label">Amount<input className="input" name="amount" inputMode="decimal" defaultValue={initial?.amount || ""} required /></label>
      <label className="label">Category
        <select className="select" name="categoryId" defaultValue={initial?.categoryId || categories.find((category) => category.name === "Uncategorized")?.id}>
          {categories.map((category) => <option key={category.id} value={category.id}>{category.name}</option>)}
        </select>
      </label>
      <label className="label">Date<input className="input" type="date" name="date" defaultValue={initial?.date || ""} required /></label>
      <label className="label">Status
        <select className="select" name="status" defaultValue={initial?.status || "recorded"}>
          <option value="recorded">recorded</option>
          <option value="void">void</option>
        </select>
      </label>
      <label className="label">Receipt note<textarea className="textarea" name="receiptNote" defaultValue={initial?.receiptNote || ""} /></label>
      <label className="label">Receipt file
        <span className="help">Optional PNG, JPEG, WEBP, PDF, or text. 2 MB maximum.</span>
        <input className="input" type="file" name="receipt" accept="image/png,image/jpeg,image/webp,application/pdf,text/plain" />
      </label>
      <SubmitButton>{submitLabel}</SubmitButton>
    </StatefulForm>
  );
}
