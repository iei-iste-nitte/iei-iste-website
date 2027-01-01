"use client";

import { useState } from "react";
export const styles = {
  badge: "auth-badge",
  bar: "auth-bar",
  body: "auth-body",
  button: "auth-button",
  card: "auth-card",
  error: "auth-error",
  eyebrow: "auth-eyebrow",
  form: "auth-form",
  input: "auth-input",
  intro: "auth-intro",
  link: "auth-link",
  list: "auth-list",
  page: "auth-page",
  toggle: "auth-toggle",
};

// Plain <a> links on purpose: a full page load lets the 3D background set itself up again.
export function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <main className={styles.page}>
      <header className={styles.bar}>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="brand">
          <span className="brand-mark">IEI</span>
          <span className="brand-cross">×</span>
          <span className="brand-mark">ISTE</span>
          <span className="brand-divider" />
          <span className="brand-campus">NITTE</span>
        </a>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className={styles.link}>Back to website</a>
      </header>
      <div className={styles.body}>
        <div className={styles.intro}>
          <span className={styles.eyebrow}>NITTE STUDENT TECHNICAL COMMUNITY</span>
          <strong>
            THINK.<br />
            <span className="gradient-text">CREATE.</span><br />
            INNOVATE.
          </strong>
          <p>Sign in to your IEI × ISTE NITTE account.</p>
        </div>
        <div className={styles.card}>
          <h1>{title}</h1>
          {children}
        </div>
      </div>
    </main>
  );
}

export function Field({ label, type, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  const secret = type === "password";
  return (
    <label>
      {label}
      <span className={styles.input}>
        <input required {...props} type={secret && show ? "text" : type} />
        {secret && (
          <button type="button" className={styles.toggle} onClick={() => setShow(!show)}>
            {show ? "Hide" : "Show"}
          </button>
        )}
      </span>
    </label>
  );
}

export const cleanEmail = (v: string) => v.trim().toLowerCase();
export const validEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);

/** Runs a form action, tracking the busy state and showing any error. */
export function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Try again.");
    }
    setBusy(false);
  }
  return { busy, error, run };
}
