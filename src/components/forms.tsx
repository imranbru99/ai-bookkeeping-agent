"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import type { ActionState } from "@/lib/action-state";
import { loginAction, registerAction } from "@/server/auth-actions";
import { contactAction } from "@/server/public-actions";
import { CONTACT_TOPICS } from "@/lib/site";

export function StatefulForm({
  action,
  children,
  className,
}: {
  action: (state: ActionState, formData: FormData) => Promise<ActionState>;
  children: React.ReactNode;
  className?: string;
}) {
  const [state, formAction] = useActionState(action, {} as ActionState);
  return (
    <form action={formAction} className={className}>
      {state.error ? <p role="alert" className="alert alert-danger">{state.error}</p> : null}
      {state.success ? <p role="status" className="alert alert-good">{state.success}</p> : null}
      {children}
    </form>
  );
}

export function SubmitButton({ children, className = "btn" }: { children: React.ReactNode; className?: string }) {
  const { pending } = useFormStatus();
  return (
    <button className={className} type="submit" disabled={pending}>
      {pending ? "Saving…" : children}
    </button>
  );
}

export function ConfirmSubmit({
  label,
  message,
  className = "btn-danger",
}: {
  label: string;
  message: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button
      className={className}
      type="submit"
      disabled={pending}
      onClick={(event) => {
        if (!window.confirm(message)) event.preventDefault();
      }}
    >
      {pending ? "Working…" : label}
    </button>
  );
}

export function LoginForm({ next }: { next?: string }) {
  const [state, action] = useActionState(loginAction, {} as ActionState);
  return (
    <form action={action} className="grid gap-4">
      {state.error ? <p role="alert" className="alert alert-danger">{state.error}</p> : null}
      <input type="hidden" name="next" value={next || "/dashboard"} />
      <label className="label">
        Email
        <input className="input" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="label">
        Password
        <input className="input" name="password" type="password" autoComplete="current-password" required />
      </label>
      <SubmitButton>Sign in</SubmitButton>
    </form>
  );
}

export function RegisterForm() {
  const [state, action] = useActionState(registerAction, {} as ActionState);
  return (
    <form action={action} className="grid gap-4">
      {state.error ? <p role="alert" className="alert alert-danger">{state.error}</p> : null}
      {state.success ? <p role="status" className="alert alert-good">{state.success}</p> : null}
      <label className="label" style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <label className="label">
        Name
        <input className="input" name="name" autoComplete="name" required />
      </label>
      <label className="label">
        Business name
        <input className="input" name="businessName" autoComplete="organization" />
      </label>
      <label className="label">
        Email
        <input className="input" name="email" type="email" autoComplete="email" required />
      </label>
      <label className="label">
        Password
        <span className="help">8 to 72 characters, with a letter and a number.</span>
        <input className="input" name="password" type="password" autoComplete="new-password" required minLength={8} />
      </label>
      <SubmitButton>Create account</SubmitButton>
    </form>
  );
}

export function ContactForm() {
  const [state, action] = useActionState(contactAction, {} as ActionState);
  return (
    <form action={action} className="grid gap-4">
      {state.error ? <p role="alert" className="alert alert-danger">{state.error}</p> : null}
      {state.success ? <p role="status" className="alert alert-good">{state.success}</p> : null}
      <label className="label" style={{ position: "absolute", left: "-9999px" }} aria-hidden="true">
        Website
        <input name="website" tabIndex={-1} autoComplete="off" />
      </label>
      <label className="label">
        Name
        <input className="input" name="name" required />
      </label>
      <label className="label">
        Email
        <input className="input" name="email" type="email" required />
      </label>
      <label className="label">
        Company
        <input className="input" name="company" />
      </label>
      <label className="label">
        Topic
        <select className="select" name="topic" defaultValue="Sales">
          {CONTACT_TOPICS.map((topic) => (
            <option key={topic}>{topic}</option>
          ))}
        </select>
      </label>
      <label className="label">
        Message
        <textarea className="textarea" name="message" required minLength={20} />
      </label>
      <SubmitButton>Send message</SubmitButton>
    </form>
  );
}

export function ThemeToggle() {
  return (
    <button
      type="button"
      className="btn-quiet"
      onClick={() => {
        const next = !document.documentElement.classList.contains("dark");
        document.documentElement.classList.toggle("dark", next);
        localStorage.setItem("books-theme", next ? "dark" : "light");
      }}
    >
      Theme
    </button>
  );
}
