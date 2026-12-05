export type LineAmounts = {
  qtyHundredths: number;
  unitAmountCents: number;
};

export type ComputedLine = LineAmounts & {
  lineTotalCents: number;
};

export function lineTotalCents(qtyHundredths: number, unitAmountCents: number) {
  if (!Number.isInteger(qtyHundredths) || !Number.isInteger(unitAmountCents)) {
    throw new Error("Quantity and unit amount must be integers.");
  }
  if (qtyHundredths < 0 || unitAmountCents < 0) {
    throw new Error("Quantity and unit amount cannot be negative.");
  }
  const product = qtyHundredths * unitAmountCents;
  if (!Number.isSafeInteger(product)) {
    throw new Error("Line amount is too large.");
  }
  return Math.round(product / 100);
}

export function invoiceTotals(lines: LineAmounts[], taxRateBps: number) {
  if (!Number.isInteger(taxRateBps) || taxRateBps < 0 || taxRateBps > 10000) {
    throw new Error("Tax rate must be between 0 and 10000 basis points.");
  }
  const computed: ComputedLine[] = lines.map((line) => ({
    ...line,
    lineTotalCents: lineTotalCents(line.qtyHundredths, line.unitAmountCents),
  }));
  const subtotalCents = computed.reduce((sum, line) => sum + line.lineTotalCents, 0);
  if (!Number.isSafeInteger(subtotalCents)) {
    throw new Error("Invoice subtotal is too large.");
  }
  const taxCents = Math.round((subtotalCents * taxRateBps) / 10000);
  return {
    lines: computed,
    subtotalCents,
    taxCents,
    totalCents: subtotalCents + taxCents,
  };
}

export function paidCents(payments: { amountCents: number }[]) {
  return payments.reduce((sum, payment) => sum + payment.amountCents, 0);
}

export function balanceCents(totalCents: number, payments: { amountCents: number }[]) {
  return Math.max(0, totalCents - paidCents(payments));
}

export function reconcileStatus(status: string, totalCents: number, paid: number) {
  if (status === "draft" || status === "void") return status;
  if (totalCents === 0) return paid > 0 ? "paid" : status;
  if (paid <= 0) return "sent";
  if (paid >= totalCents) return "paid";
  return "partial";
}

export function formatMoney(cents: number) {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  const body = `${dollars.toLocaleString("en-US")}.${String(remainder).padStart(2, "0")}`;
  return negative ? `-$${body}` : `$${body}`;
}

export function formatMoneyPlain(cents: number) {
  const negative = cents < 0;
  const abs = Math.abs(Math.trunc(cents));
  const dollars = Math.floor(abs / 100);
  const remainder = abs % 100;
  const body = `${dollars}.${String(remainder).padStart(2, "0")}`;
  return negative ? `-${body}` : body;
}

export function formatQty(hundredths: number) {
  const negative = hundredths < 0;
  const abs = Math.abs(Math.trunc(hundredths));
  const whole = Math.floor(abs / 100);
  const fraction = abs % 100;
  const text = `${whole}.${String(fraction).padStart(2, "0")}`;
  return negative ? `-${text}` : text;
}

export function formatBps(bps: number) {
  const whole = Math.trunc(bps / 100);
  const fraction = Math.abs(bps % 100);
  if (fraction === 0) return `${whole}%`;
  return `${whole}.${String(fraction).padStart(2, "0")}%`;
}

export function bpsToPercentInput(bps: number) {
  const whole = Math.trunc(bps / 100);
  const fraction = Math.abs(bps % 100);
  if (fraction === 0) return String(whole);
  return `${whole}.${String(fraction).padStart(2, "0")}`;
}

export function dollarsToInput(cents: number) {
  return formatMoneyPlain(cents);
}
