import type { Metadata } from "next";
import { ContactForm } from "@/components/forms";
import { getSetting } from "@/lib/settings";

export const metadata: Metadata = {
  title: "Contact",
  description: "Write to the BooksAgent desk. Messages are stored for the admin inbox.",
};

export default async function ContactPage() {
  const email = await getSetting("supportEmail", "hello@booksagent.test");
  return (
    <div className="mx-auto grid max-w-5xl gap-8 px-4 py-14 md:grid-cols-2">
      <div>
        <h1 className="text-4xl">Contact the desk</h1>
        <p className="mt-3 text-muted">
          Messages are saved in the database and appear for admins. This app does not send email. The published support address is {email}.
        </p>
      </div>
      <div className="card">
        <ContactForm />
      </div>
    </div>
  );
}
