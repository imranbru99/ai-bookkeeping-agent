import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { PERMISSIONS, keysForRole } from "../src/lib/permissions";
import { invoiceTotals } from "../src/lib/money";
import { enqueueJob, processPendingJobs } from "../src/lib/jobs";
import { prisma as appPrisma } from "../src/lib/prisma";

const prisma = new PrismaClient();

function dayOffset(days: number) {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + days, 12, 0, 0));
}

function dateInMonth(day: number) {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(day, last), 12, 0, 0));
}

const categories = [
  { name: "Uncategorized", keywords: "" },
  { name: "Software", keywords: "adobe,github,figma,slack,notion,aws,microsoft,zoom,dropbox,canva" },
  { name: "Travel", keywords: "uber,lyft,airline,delta,united,hotel,airbnb,marriott,amtrak" },
  { name: "Meals", keywords: "restaurant,cafe,starbucks,doordash,grubhub,lunch,dinner,coffee" },
  { name: "Rent", keywords: "rent,wework,lease,regus" },
  { name: "Utilities", keywords: "electric,water,internet,comcast,verizon,utility,power,gas" },
];

const plans = [
  {
    key: "solo",
    name: "Solo",
    priceCents: 0,
    description: "A single owner keeping one ledger.",
    highlighted: false,
    sortOrder: 1,
    features: "1 user seat\nClients, invoices, and expenses\nMonthly cash-basis profit and loss\nIn-app notifications",
  },
  {
    key: "studio",
    name: "Studio",
    priceCents: 1900,
    description: "The working set for a small studio that bills retainers and project work.",
    highlighted: true,
    sortOrder: 2,
    features: "Everything in Solo\nDuplicate invoice warnings\nVendor categorization rules\nReceipt notes and file records\nCSV export",
  },
  {
    key: "firm",
    name: "Firm",
    priceCents: 4900,
    description: "Owners plus a bookkeeper, with an audit trail.",
    highlighted: false,
    sortOrder: 3,
    features: "Everything in Studio\nStaff seats for bookkeepers\nRole permissions\nAudit log\nShared job queue",
  },
];

const posts = [
  {
    slug: "cash-basis-vs-accrual-for-a-solo-studio",
    title: "Cash basis versus accrual for a solo studio",
    excerpt: "BooksAgent profit is cash collected minus expenses dated in the month. The invoiced total sits beside it so unpaid work stays visible.",
    content: `A solo studio usually wants the report that matches the bank account. Cash basis does that. Income is recorded when the payment arrives, and an expense is recorded when you date the cost. Accrual basis records income when you issue the invoice and the expense when you incur it, even if nobody has moved money yet.

## What this ledger counts

The profit and loss page is cash basis, and it says so. Cash income is the sum of payments whose paid date falls in the selected month, skipping payments on void invoices. Expenses are rows dated in that month with status recorded. Profit is income minus those expenses. A voided expense stays in the list for history and is left out of the total.

The same page shows the invoiced total for invoices issued that month, excluding drafts and voids. That number is not profit. It is the work you billed. A retainer invoiced on the 28th and paid on the 3rd of the next month is invoiced in the first month and cash income in the second.

## A partial payment

If a client pays half, the invoice status becomes partial and only the amount received counts as income. The open balance stays in outstanding receivables until the rest arrives or you void an unpaid invoice. Drafts are not receivables. They have not been sent.

## Why both numbers are on the page

Cash profit can look healthy in a month when you collect old invoices, and thin in a month when you bill a lot and collect little. Reading the invoiced total next to cash income keeps those two stories apart. The dashboard uses the same payment and expense rules for the current month, and it adds outstanding receivables and an overdue count so the uncollected work is not only a footnote.`,
  },
  {
    slug: "catching-duplicate-invoices-before-they-post",
    title: "Catching a duplicate invoice before it is treated as new work",
    excerpt: "The duplicate check compares client, total, and issue date within three days. It warns. It does not block the invoice.",
    content: `Duplicate invoices show up in ordinary studio work. A draft gets rebuilt after a call. A milestone is billed twice. Two invoices share a client and a round number because the scope really was the same price. The useful check is specific enough to catch the accident and honest enough to admit the false alarm.

## The rule

When an invoice is saved, BooksAgent enqueues an INVOICE_PROCESS job. The processor recomputes every line in integer cents, adds tax from the stored basis points, and reconciles status from payments. If duplicate detection is on, it then looks for another non-void invoice with the same client, the same total, and an issue date within three days.

Void invoices are ignored, so cancelling one copy clears it from the comparison. The warning is stored on the invoice and a notification is written the first time the flag turns on. You can still mark the invoice sent. Similar retainers inside a three-day window will warn, and that is the tradeoff of this rule.

## Where the work runs

The check does not run in the browser. The queue is a Job table. An admin or a staff member can run pending jobs from the admin desk, and the same function runs with npm run jobs. Turning duplicateDetectEnabled off tells the next job to clear the warning instead of setting it.

A later model can replace the comparison inside that job. The invoice save will still enqueue INVOICE_PROCESS with the invoice id. The queue, the audit row, and the notification stay the contract.

## What to do with a warning

Open both invoice numbers. If one is a rebuilt draft, void or delete the extra copy before a payment lands. Paid and partial invoices are kept, because deleting them would erase the payment history. Remove the payment first if the money was recorded on the wrong invoice.`,
  },
];

async function main() {
  for (const [key, description] of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { key },
      update: { description },
      create: { key, description },
    });
  }
  const permissionRows = await prisma.permission.findMany();
  const permissionByKey = new Map(permissionRows.map((row) => [row.key, row.id]));

  const roleDescriptions = {
    ADMIN: "Full access, including roles and user deletion.",
    STAFF: "Bookkeeping desk. Cannot change roles or delete users.",
    USER: "Own clients, invoices, expenses, reports, and profile.",
  } as const;

  for (const name of ["ADMIN", "STAFF", "USER"] as const) {
    const role = await prisma.role.upsert({
      where: { name },
      update: { description: roleDescriptions[name] },
      create: { name, description: roleDescriptions[name] },
    });
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    await prisma.rolePermission.createMany({
      data: keysForRole(name).map((key) => ({ roleId: role.id, permissionId: permissionByKey.get(key)! })),
    });
  }

  const roles = await prisma.role.findMany();
  const roleId = (name: string) => roles.find((role) => role.name === name)!.id;
  const people = [
    { email: "admin@booksagent.test", password: "Admin12345!", name: "Avery Lang", businessName: "BooksAgent HQ", role: "ADMIN", planKey: "firm" },
    { email: "staff@booksagent.test", password: "Staff12345!", name: "Priya Shah", businessName: "BooksAgent Desk", role: "STAFF", planKey: "studio" },
    { email: "user@booksagent.test", password: "User12345!", name: "Jordan Hale", businessName: "Hale Studio", role: "USER", planKey: "studio" },
  ];
  for (const person of people) {
    const passwordHash = await bcrypt.hash(person.password, 10);
    await prisma.user.upsert({
      where: { email: person.email },
      update: { passwordHash, name: person.name, businessName: person.businessName, roleId: roleId(person.role), planKey: person.planKey },
      create: { email: person.email, passwordHash, name: person.name, businessName: person.businessName, roleId: roleId(person.role), planKey: person.planKey },
    });
  }

  for (const category of categories) {
    await prisma.category.upsert({
      where: { name: category.name },
      update: { keywords: category.keywords },
      create: { ...category, kind: "expense" },
    });
  }
  for (const plan of plans) {
    await prisma.pricingPlan.upsert({ where: { key: plan.key }, update: plan, create: plan });
  }
  for (const post of posts) {
    await prisma.blogPost.upsert({
      where: { slug: post.slug },
      update: { ...post, published: true },
      create: { ...post, published: true, publishedAt: new Date() },
    });
  }

  const quotes = [
    { quote: "Monday starts with the overdue count, not a search through sent mail.", author: "June Park", role: "Principal", company: "Park Editorial", sortOrder: 1 },
    { quote: "A partial transfer used to disappear. The invoice now says partial as soon as the amount is recorded.", author: "Chris Adelayo", role: "Owner", company: "Adelayo Consulting", sortOrder: 2 },
    { quote: "I can see whether the month made money after rent and materials without building a spreadsheet.", author: "Ren Sato", role: "Designer", company: "Room Tone", sortOrder: 3 },
  ];
  for (const quote of quotes) {
    const existing = await prisma.testimonial.findFirst({ where: { author: quote.author, company: quote.company } });
    if (existing) await prisma.testimonial.update({ where: { id: existing.id }, data: { ...quote, published: true } });
    else await prisma.testimonial.create({ data: { ...quote, published: true } });
  }

  const settings: Record<string, string> = {
    companyName: "BooksAgent",
    supportEmail: "hello@booksagent.test",
    autoCategorizeEnabled: "true",
    duplicateDetectEnabled: "true",
    defaultTaxRateBps: "0",
  };
  for (const [key, value] of Object.entries(settings)) {
    await prisma.setting.upsert({ where: { key }, update: { value }, create: { key, value } });
  }

  if ((await prisma.contactMessage.count()) === 0) {
    await prisma.contactMessage.create({
      data: {
        name: "Samira Qureshi",
        email: "samira@fieldday.test",
        company: "Field Day Goods",
        topic: "Sales",
        message: "We are a two-person studio. Can a bookkeeper see invoices and record payments without being able to delete the owner account?",
        status: "new",
      },
    });
  }

  const owner = await prisma.user.findUniqueOrThrow({ where: { email: "user@booksagent.test" } });
  const admin = await prisma.user.findUniqueOrThrow({ where: { email: "admin@booksagent.test" } });
  if ((await prisma.client.count({ where: { userId: owner.id } })) === 0) {
    await seedLedger(owner.id, admin.id);
  }

  const results = await processPendingJobs(100);
  console.log(`Processed ${results.length} job(s).`);
}

async function seedLedger(userId: string, adminId: string) {
  const categoryRows = await prisma.category.findMany();
  const categoryId = (name: string) => {
    const found = categoryRows.find((category) => category.name === name);
    if (!found) throw new Error(`Missing category ${name}`);
    return found.id;
  };
  const maya = await prisma.client.create({ data: { userId, name: "Maya Chen", email: "maya@northwind.studio", company: "Northwind Studio", address: "18 Harbor Lane\nPortland, ME 04101" } });
  const owen = await prisma.client.create({ data: { userId, name: "Owen Blake", email: "owen@harborandco.test", company: "Harbor and Co", address: "400 Exchange Street\nSuite 12\nProvidence, RI 02903" } });
  const lila = await prisma.client.create({ data: { userId, name: "Lila Ortiz", email: "lila@fieldnote.test", company: "Fieldnote Ceramics", address: "9 Kiln Court\nBeacon, NY 12508" } });
  const jonah = await prisma.client.create({ data: { userId, name: "Jonah Adeyemi", email: "jonah@brightline.legal", company: "Brightline Legal", address: "77 State Street\nBoston, MA 02109" } });

  await createInvoice({
    userId,
    clientId: maya.id,
    number: "INV-1001",
    issueDate: dayOffset(-20),
    dueDate: dayOffset(-5),
    status: "sent",
    taxRateBps: 0,
    notes: "Brand workshop and revision hours.",
    lines: [
      { description: "Brand workshop", qtyHundredths: 100, unitAmountCents: 180000 },
      { description: "Revision hours", qtyHundredths: 350, unitAmountCents: 15000 },
    ],
  });
  await createInvoice({
    userId,
    clientId: maya.id,
    number: "INV-1002",
    issueDate: dayOffset(-18),
    dueDate: dayOffset(10),
    status: "sent",
    taxRateBps: 0,
    notes: "Second copy of the workshop total. The job should flag both invoices.",
    lines: [{ description: "Brand workshop package", qtyHundredths: 100, unitAmountCents: 232500 }],
  });
  const partial = await createInvoice({
    userId,
    clientId: owen.id,
    number: "INV-1003",
    issueDate: dayOffset(-10),
    dueDate: dayOffset(20),
    status: "sent",
    taxRateBps: 800,
    notes: "Monthly retainer, taxed at 8.00%.",
    lines: [{ description: "Monthly retainer", qtyHundredths: 100, unitAmountCents: 240000 }],
  });
  await prisma.payment.create({
    data: { invoiceId: partial.id, amountCents: 100000, paidAt: dateInMonth(2), method: "Bank transfer", note: "First installment" },
  });
  const paid = await createInvoice({
    userId,
    clientId: lila.id,
    number: "INV-1004",
    issueDate: dayOffset(-12),
    dueDate: dayOffset(-2),
    status: "sent",
    taxRateBps: 0,
    notes: "Product photography day.",
    lines: [{ description: "Product photos", qtyHundredths: 800, unitAmountCents: 9500 }],
  });
  await prisma.payment.create({
    data: { invoiceId: paid.id, amountCents: 76000, paidAt: dateInMonth(3), method: "Card", note: "Paid in full" },
  });
  await createInvoice({
    userId,
    clientId: jonah.id,
    number: "INV-1005",
    issueDate: dayOffset(0),
    dueDate: dayOffset(14),
    status: "draft",
    taxRateBps: 0,
    notes: "Draft until the scope is confirmed.",
    lines: [{ description: "Contract review", qtyHundredths: 225, unitAmountCents: 22000 }],
  });
  await createInvoice({
    userId,
    clientId: owen.id,
    number: "INV-1006",
    issueDate: dayOffset(-3),
    dueDate: dayOffset(7),
    status: "sent",
    taxRateBps: 0,
    notes: "Rush landing page.",
    lines: [{ description: "Rush landing page", qtyHundredths: 100, unitAmountCents: 64000 }],
  });

  const uploadDir = path.join(process.cwd(), "public", "uploads");
  await mkdir(uploadDir, { recursive: true });
  const fileName = "wework-receipt.txt";
  await writeFile(path.join(uploadDir, fileName), "WeWork desk, Hale Studio, monthly membership.\n", "utf8");
  const asset = await prisma.mediaAsset.create({
    data: { userId, fileName, mimeType: "text/plain", byteSize: 48, url: `/uploads/${fileName}` },
  });

  const expenseRows: { vendor: string; amountCents: number; category: string; note: string; status: string; source: string; day: number; media?: boolean }[] = [
    { vendor: "WeWork", amountCents: 90000, category: "Rent", note: "Monthly desk", status: "recorded", source: "manual", day: 1, media: true },
    { vendor: "Adobe Creative Cloud", amountCents: 5999, category: "Uncategorized", note: "Design apps", status: "recorded", source: "manual", day: 1 },
    { vendor: "Delta", amountCents: 42050, category: "Travel", note: "Client visit flight", status: "recorded", source: "manual", day: 2 },
    { vendor: "Corner Cafe", amountCents: 1840, category: "Uncategorized", note: "Working lunch", status: "recorded", source: "manual", day: 2 },
    { vendor: "City Power utility", amountCents: 8612, category: "Uncategorized", note: "Studio electric bill", status: "recorded", source: "manual", day: 3 },
    { vendor: "GitHub", amountCents: 4400, category: "Software", note: "Team plan", status: "recorded", source: "manual", day: 3 },
    { vendor: "Uber", amountCents: 3725, category: "Travel", note: "Airport transfer", status: "recorded", source: "manual", day: 4 },
    { vendor: "Starbucks", amountCents: 1200, category: "Meals", note: "Entered twice and voided", status: "void", source: "manual", day: 4 },
  ];
  for (const row of expenseRows) {
    const expense = await prisma.expense.create({
      data: {
        userId,
        vendor: row.vendor,
        amountCents: row.amountCents,
        categoryId: categoryId(row.category),
        date: dateInMonth(row.day),
        receiptNote: row.note,
        status: row.status,
        categorySource: row.source,
        mediaAssetId: row.media ? asset.id : null,
      },
    });
    if (row.category === "Uncategorized" && row.status === "recorded") {
      await enqueueJob("EXPENSE_CATEGORIZE", { expenseId: expense.id });
    }
  }

  await prisma.notification.create({
    data: {
      userId: adminId,
      title: "New contact message",
      body: "Samira Qureshi wrote about Sales.",
      href: "/admin/messages",
    },
  });
  await prisma.auditLog.create({
    data: {
      actorId: adminId,
      action: "seed.bootstrap",
      entityType: "User",
      entityId: userId,
      summary: "Seeded the Hale Studio ledger, plans, posts, and feature flags.",
    },
  });
}

async function createInvoice(input: {
  userId: string;
  clientId: string;
  number: string;
  issueDate: Date;
  dueDate: Date;
  status: string;
  taxRateBps: number;
  notes: string;
  lines: { description: string; qtyHundredths: number; unitAmountCents: number }[];
}) {
  const totals = invoiceTotals(input.lines, input.taxRateBps);
  const invoice = await prisma.invoice.create({
    data: {
      userId: input.userId,
      clientId: input.clientId,
      number: input.number,
      issueDate: input.issueDate,
      dueDate: input.dueDate,
      status: input.status,
      taxRateBps: input.taxRateBps,
      notes: input.notes,
      subtotalCents: totals.subtotalCents,
      taxCents: totals.taxCents,
      totalCents: totals.totalCents,
      lines: {
        create: totals.lines.map((line, index) => ({
          description: input.lines[index].description,
          qtyHundredths: line.qtyHundredths,
          unitAmountCents: line.unitAmountCents,
          lineTotalCents: line.lineTotalCents,
          sortOrder: index,
        })),
      },
    },
  });
  await enqueueJob("INVOICE_PROCESS", { invoiceId: invoice.id });
  return invoice;
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
    await appPrisma.$disconnect();
  });
