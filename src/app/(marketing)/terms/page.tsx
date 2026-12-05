import type { Metadata } from "next";

export const metadata: Metadata = { title: "Terms", description: "Terms for using the BooksAgent ledger." };

export default function TermsPage() {
  return (
    <article className="mx-auto max-w-3xl space-y-4 px-4 py-14 text-lg">
      <h1 className="text-4xl">Terms</h1>
      <p>BooksAgent is a bookkeeping workspace. You are responsible for the clients, amounts, and tax rates you enter. The application calculates totals from those inputs. It does not file taxes and it does not give legal or accounting advice.</p>
      <p>Invoice status follows payments. A duplicate warning means another non-void invoice shares the client, the total, and an issue date within three days. You may still send the invoice if the work is distinct.</p>
      <p>Plan names and prices are catalog content. Selecting a plan does not create a subscription and does not entitle you to a billed service, because no payment processor is connected.</p>
      <p>Do not upload files you do not have the right to store. Receipt files are kept on the server under a public uploads path, so treat that folder as reachable by anyone who has the file URL.</p>
      <p>The software is provided under the MIT license included with the project. The authors are not liable for lost records, incorrect totals caused by bad inputs, or decisions you make from a report.</p>
    </article>
  );
}
