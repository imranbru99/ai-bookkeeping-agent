import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getCurrentUser } from "@/lib/auth";
import { getSetting } from "@/lib/settings";

export default async function MarketingLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser();
  const company = await getSetting("companyName", "BooksAgent");
  const supportEmail = await getSetting("supportEmail", "hello@booksagent.test");
  return (
    <div className="flex min-h-screen flex-col">
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteHeader user={user} />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter company={company} supportEmail={supportEmail} />
    </div>
  );
}
