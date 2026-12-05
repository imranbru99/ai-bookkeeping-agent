export const SITE_NAME = "BooksAgent";

export const SITE_DESCRIPTION =
  "BooksAgent helps freelancers and small firms create invoices, record expenses, match payments, and read monthly profit. Duplicate detection and vendor categories run on a local job queue.";

export function siteUrl() {
  const raw = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  try {
    return new URL(raw);
  } catch {
    return new URL("http://localhost:3000");
  }
}

export function safeNext(value: FormDataEntryValue | string | null | undefined, fallback = "/dashboard") {
  const raw = typeof value === "string" ? value : "";
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.includes("\\") || raw.includes("\n") || raw.includes("?")) {
    return fallback;
  }
  return raw;
}

export const PAGE_SIZE = 20;

export const PAYMENT_METHODS = ["Bank transfer", "Card", "Cash", "Check", "Other"] as const;

export const CONTACT_TOPICS = ["Sales", "Support", "Partnerships", "Press"] as const;

export const INVOICE_STATUS_LABEL: Record<string, string> = {
  draft: "Draft",
  sent: "Sent",
  partial: "Partial",
  paid: "Paid",
  void: "Void",
};
