# BooksAgent

AI Bookkeeping & Invoice Processing Agent for freelancers and small firms. Owners create invoices, record expenses, match payments, and read monthly profit. Bookkeepers and admins work from a shared desk. Duplicate detection and vendor categories are deterministic jobs, standing in for a future model.

Money is integer cents. Invoice totals are computed on the server.

Website: https://imrandev.bd

## Features

- **Dashboard.** Outstanding receivables, expenses this month, cash collected this month, and the count of overdue invoices.
- **Clients.** Name, email, company, and address. A client with invoices cannot be deleted until those invoices are gone.
- **Invoices.** Draft, sent, partial, paid, and void. Line quantity supports two decimals. Tax is a percent stored as basis points.
- **Payments.** Record a partial amount. The open balance is total minus payments. Overpayment is rejected. Status updates immediately and is checked again by the job.
- **Duplicate warning.** Same client, same total, issue dates within three days. Void invoices are ignored. The warning is a flag, not a block.
- **Expenses.** Vendor, amount, date, receipt note, optional file, and category. Uncategorized vendors are matched to keywords when the queue runs.
- **Profit and loss.** Cash basis for a chosen month: payments received minus recorded expenses, plus the invoiced total for context.
- **Roles.** Admin, staff, and user permissions live in the database. Staff cannot change roles or delete users.
- **Admin desk.** Charts, every entity, audit log, CSV export, feature flags, and a button that runs the same processor as npm run jobs.

## Windows setup

Use Node.js 20 or newer and npm. From PowerShell:

```powershell
cd C:\Users\USER\Documents\future950\apps\ai-bookkeeping-agent
copy .env.example .env
npm install
npx prisma migrate dev --name init
npm run db:seed
npm run dev
```

Open http://localhost:3000.

The database file is `prisma/dev.db`. `DATABASE_URL` in `.env` is `file:./dev.db`, which Prisma resolves relative to the `prisma` folder. `JWT_SECRET` must be at least 32 characters. `NEXT_PUBLIC_APP_URL` is used for the sitemap, Open Graph, and JSON-LD.

## Production

```powershell
npx prisma migrate deploy
npm run db:seed
npm run build
npm start
```

Set a unique `JWT_SECRET` before anyone else can reach the server. `npm run build` generates the Prisma client and then builds Next.js.

## Jobs

Saving an invoice enqueues `INVOICE_PROCESS`. Saving an expense as Uncategorized enqueues `EXPENSE_CATEGORIZE`. Jobs stay pending until a processor runs.

```powershell
npm run jobs
```

The admin desk has the same button. It calls the same function. There is no Redis.

`autoCategorizeEnabled` and `duplicateDetectEnabled` live in Settings. When a flag is off, the next job leaves the category alone or clears the duplicate warning.

## Seed logins

| Role | Email | Password |
| --- | --- | --- |
| Admin | admin@booksagent.test | Admin12345! |
| Staff | staff@booksagent.test | Staff12345! |
| User | user@booksagent.test | User12345! |

Running the seed again resets those three passwords and refreshes roles, categories, plans, and posts. It does not duplicate the Hale Studio ledger if that user already has clients.

Staff can work in admin, including users, but cannot change roles or delete users. That rule is enforced in the server, not only in the form.

## Checks

```powershell
npm run check
```

This asserts the cent math used by invoices: line totals, 8% tax, parsers, and the longest-keyword category match.

## Structure

- `prisma/schema.prisma` — users, roles, permissions, clients, invoices, lines, expenses, payments, categories, notifications, audit, files, settings, blog, contact, testimonials, plans, jobs
- `prisma/seed.ts` — roles, demo ledger, two posts, three plans
- `src/middleware.ts` — JWT cookie gate for the ledger, admin, and CSV routes
- `src/lib/money.ts` — integer cent math
- `src/lib/jobs.ts` — enqueue and process
- `src/app/(marketing)` — public pages
- `src/app/(app)` — owner ledger
- `src/app/admin` — staff and admin desk
- `src/app/api/export` — invoice and expense CSV
- `scripts/jobs.ts` — `npm run jobs`

## Future AI

`INVOICE_PROCESS` and `EXPENSE_CATEGORIZE` are the seams. Today the invoice job recomputes totals, reconciles status from payments, and flags a duplicate when the client, total, and issue date (within three days) match another non-void invoice. The expense job maps vendor keywords to Software, Travel, Meals, Rent, or Utilities when the category is still Uncategorized.

A later worker can replace those two functions with a model call. Invoice and expense saves already enqueue a job id and payload. No external model is called now, and no paid API is required.

## Limits

- Plans are catalog content. Choosing one does not charge a card or hide features.
- Notifications stay in the app. There is no email delivery.
- Login rate limiting is in memory for this process.
- Receipt files are stored under `public/uploads`.
- The ledger calendar is UTC.
- SQLite is the database. One file, one writer at a time.

## License

MIT. See `LICENSE`.

## Contact

Imran Ahmed
Email: me@imrandev.bd
GitHub: https://github.com/imranbru99
