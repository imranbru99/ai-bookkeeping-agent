"use client";

import "./globals.css";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body>
        <div className="mx-auto max-w-xl px-4 py-24">
          <p className="text-sm font-semibold uppercase tracking-wide">500</p>
          <h1 className="mt-2 text-4xl">BooksAgent hit a server error.</h1>
          <p className="mt-3">The application shell failed. Retry the last action.</p>
          <button className="btn mt-6" type="button" onClick={() => reset()}>Try again</button>
        </div>
      </body>
    </html>
  );
}
