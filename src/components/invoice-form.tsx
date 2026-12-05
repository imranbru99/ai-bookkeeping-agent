"use client";

import { useMemo, useState } from "react";
import { useActionState } from "react";
import type { ActionState } from "@/lib/action-state";
import { bpsToPercentInput, formatMoney, invoiceTotals } from "@/lib/money";
import { parseDollarsToCents, parsePercentToBps, parseQtyToHundredths } from "@/lib/parse";
import { SubmitButton } from "./forms";

type DraftLine = { description: string; qty: string; unit: string };
type ClientOption = { id: string; name: string; company: string; userId: string };
type UserOption = { id: string; name: string; email: string };

export function InvoiceForm({
  action,
  clients,
  users,
  submitLabel,
  scope,
  lockAmounts = false,
  initial,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  clients: ClientOption[];
  users?: UserOption[];
  submitLabel: string;
  scope: "own" | "all";
  lockAmounts?: boolean;
  initial?: {
    id?: string;
    userId: string;
    clientId: string;
    issueDate: string;
    dueDate: string;
    taxPercent: string;
    notes: string;
    lines: DraftLine[];
  };
}) {
  const [state, formAction] = useActionState(action, {} as ActionState);
  const [userId, setUserId] = useState(initial?.userId || users?.[0]?.id || "");
  const [lines, setLines] = useState<DraftLine[]>(initial?.lines || [{ description: "", qty: "1", unit: "" }]);
  const [taxPercent, setTaxPercent] = useState(initial?.taxPercent || "0");
  const visibleClients = users ? clients.filter((client) => client.userId === userId) : clients;

  const preview = useMemo(() => {
    const bps = parsePercentToBps(taxPercent);
    const parsed = lines.map((line) => ({
      qtyHundredths: parseQtyToHundredths(line.qty),
      unitAmountCents: parseDollarsToCents(line.unit),
    }));
    if (bps === null || parsed.some((line) => line.qtyHundredths === null || line.unitAmountCents === null)) return null;
    return invoiceTotals(
      parsed.map((line) => ({ qtyHundredths: line.qtyHundredths as number, unitAmountCents: line.unitAmountCents as number })),
      bps,
    );
  }, [lines, taxPercent]);

  function updateLine(index: number, key: keyof DraftLine, value: string) {
    setLines((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, [key]: value } : line)));
  }

  return (
    <form action={formAction} className="grid gap-5">
      {state.error ? <p role="alert" className="alert alert-danger">{state.error}</p> : null}
      {initial?.id ? <input type="hidden" name="id" value={initial.id} /> : null}
      <input type="hidden" name="scope" value={scope} />
      <input type="hidden" name="linesJson" value={JSON.stringify(lines)} />
      {users ? (
        <label className="label">
          Ledger owner
          {lockAmounts ? <input type="hidden" name="userId" value={userId} /> : null}
          <select
            className="select"
            name={lockAmounts ? undefined : "userId"}
            value={userId}
            disabled={lockAmounts}
            onChange={(event) => setUserId(event.target.value)}
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} ({user.email})
              </option>
            ))}
          </select>
        </label>
      ) : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="label">
          Client
          {lockAmounts ? <input type="hidden" name="clientId" value={initial?.clientId || ""} /> : null}
          <select className="select" name={lockAmounts ? undefined : "clientId"} defaultValue={initial?.clientId} disabled={lockAmounts} required>
            <option value="">Choose a client</option>
            {visibleClients.map((client) => (
              <option key={client.id} value={client.id}>
                {client.name}
                {client.company ? ` · ${client.company}` : ""}
              </option>
            ))}
          </select>
        </label>
        <label className="label">
          Tax rate
          <span className="help">Percent. 8.5 means 8.50%. Totals are calculated on the server.</span>
          <input
            className="input"
            name="taxPercent"
            inputMode="decimal"
            value={taxPercent}
            readOnly={lockAmounts}
            onChange={(event) => setTaxPercent(event.target.value)}
          />
        </label>
        <label className="label">
          Issue date
          {lockAmounts ? <input type="hidden" name="issueDate" value={initial?.issueDate || ""} /> : null}
          <input className="input" type="date" name={lockAmounts ? undefined : "issueDate"} defaultValue={initial?.issueDate} readOnly={lockAmounts} required />
        </label>
        <label className="label">
          Due date
          {lockAmounts ? <input type="hidden" name="dueDate" value={initial?.dueDate || ""} /> : null}
          <input className="input" type="date" name={lockAmounts ? undefined : "dueDate"} defaultValue={initial?.dueDate} readOnly={lockAmounts} required />
        </label>
      </div>
      <fieldset className="grid gap-3" disabled={false}>
        <legend className="font-semibold">Line items</legend>
        {lines.map((line, index) => (
          <div key={index} className="grid gap-2 sm:grid-cols-[1fr_8rem_9rem_auto]">
            <label className="label">
              Description
              <input
                className="input"
                value={line.description}
                readOnly={lockAmounts}
                onChange={(event) => updateLine(index, "description", event.target.value)}
              />
            </label>
            <label className="label">
              Qty
              <input className="input" value={line.qty} readOnly={lockAmounts} onChange={(event) => updateLine(index, "qty", event.target.value)} />
            </label>
            <label className="label">
              Unit amount
              <input className="input" value={line.unit} readOnly={lockAmounts} onChange={(event) => updateLine(index, "unit", event.target.value)} />
            </label>
            {lines.length > 1 && !lockAmounts ? (
              <button
                className="btn-quiet self-end"
                type="button"
                onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}
              >
                Remove
              </button>
            ) : null}
          </div>
        ))}
        {!lockAmounts ? (
          <button className="btn-ghost justify-self-start" type="button" onClick={() => setLines((current) => [...current, { description: "", qty: "1", unit: "" }])}>
            Add line
          </button>
        ) : (
          <p className="text-sm text-muted">Amounts are locked because a payment is recorded. You can still edit the note.</p>
        )}
      </fieldset>
      <label className="label">
        Notes
        <textarea className="textarea" name="notes" defaultValue={initial?.notes || ""} />
      </label>
      <div className="card" aria-live="polite">
        <p className="text-sm text-muted">Preview only. The saved invoice uses server-side integer cents.</p>
        {preview ? (
          <dl className="mt-2 grid gap-1 text-sm sm:grid-cols-3">
            <div>Subtotal <strong className="num block text-lg">{formatMoney(preview.subtotalCents)}</strong></div>
            <div>Tax <strong className="num block text-lg">{formatMoney(preview.taxCents)}</strong></div>
            <div>Total <strong className="num block text-lg">{formatMoney(preview.totalCents)}</strong></div>
          </dl>
        ) : (
          <p className="mt-2 text-sm">Enter quantities and amounts to preview the total.</p>
        )}
      </div>
      <SubmitButton>{submitLabel}</SubmitButton>
    </form>
  );
}

export function linesToDraft(
  lines: { description: string; qtyHundredths: number; unitAmountCents: number }[],
): DraftLine[] {
  return lines.map((line) => ({
    description: line.description,
    qty: (line.qtyHundredths / 100).toFixed(2),
    unit: (line.unitAmountCents / 100).toFixed(2),
  }));
}

export function taxInputFromBps(bps: number) {
  return bpsToPercentInput(bps);
}
