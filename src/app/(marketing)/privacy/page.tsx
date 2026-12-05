import type { Metadata } from "next";

export const metadata: Metadata = { title: "Privacy", description: "How BooksAgent stores account, ledger, and contact data." };

export default function PrivacyPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-4 px-4 py-14 text-lg">
      <h1 className="text-4xl">Privacy</h1>
      <p>BooksAgent stores the data you type into this application in a SQLite database on the server that hosts it. That includes your name, email, password hash, clients, invoices, expenses, payments, uploaded receipt files, and contact messages.</p>
      <p>Passwords are hashed with bcrypt. The session is a signed JSON Web Token in an httpOnly cookie named books_session. The cookie is not readable by page scripts. It lasts seven days.</p>
      <p>Theme choice is stored in local storage on your browser and is not sent to the server. The app does not run third-party advertising or analytics.</p>
      <p>Admins and staff with access can see ledger records according to their permissions. Staff cannot delete user accounts or change roles. Contact messages are visible to people with contact access.</p>
      <p>You can ask an admin to delete your user. Deleting a user removes that person&apos;s clients, invoices, expenses, notifications, and uploaded files from this database.</p>
      <p>This policy describes the demo application as shipped. If you deploy it, replace the support address in settings and review this page for your own hosting.</p>
    </article>
  );
}
