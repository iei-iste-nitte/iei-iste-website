"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Field, styles, useAction, validEmail } from "../auth/ui";
import Events from "./Events";
import Announcements from "../components/Announcements";
import Gallery from "../components/Gallery";

const fields = [
  ["full_name", "Full name"], ["usn", "USN"], ["phone", "Phone number"], ["college", "College"],
  ["college_email", "College email"], ["branch", "Branch"], ["year", "Year of study"],
  ["interests", "Areas of interest (optional)"],
] as const;
type Key = (typeof fields)[number][0];
type Profile = { id: string; email: string; role: string; membership?: string; disabled?: boolean; college_email_verified: string | null; github_username: string | null } & Record<Key, string | null>;
export default function Account() {
  const [uid, setUid] = useState("");
  const [people, setPeople] = useState<Profile[]>([]);
  const [tab, setTab] = useState("Profile");
  const [form, setForm] = useState<Partial<Record<Key, string>>>({});
  const [password, setPassword] = useState("");
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [github, setGithub] = useState("");
  const [mailCode, setMailCode] = useState("");
  const [mailSent, setMailSent] = useState("");
  const [notice, setNotice] = useState("");
  const [loadError, setLoadError] = useState("");
  const [taken, setTaken] = useState<string[]>([]);
  const [githubTaken, setGithubTaken] = useState(false);
  const { busy, error, run } = useAction();
  const db = () => supabase();
  const me = people.find((p) => p.id === uid);

  async function load() {
    const { data: { user } } = await db().auth.getUser();
    if (!user) return window.location.replace("/login");
    const p = await db().from("profiles").select("*");
    if (p.error) return setLoadError(`Could not load your profile. (${p.error.message})`);
    const mine = (p.data as Profile[]).find((x) => x.id === user.id);
    if (!mine) return setLoadError("No profile found for this account.");
    if (mine.role === "admin") return window.location.replace("/admin");
    if (mine.disabled) {
      await db().auth.signOut();
      return setLoadError("Your account has been disabled. Contact the club admin.");
    }
    setUid(user.id);
    if (!mine.full_name) setEditing(true);
    setGithub(user.identities?.find((i) => i.provider === "github")?.identity_data?.user_name ?? "");
    setPeople(p.data as Profile[]);
    // Keep what is already typed when reloading after a verification.
    setForm((typed) => Object.fromEntries(fields.map(([k]) => [k, typed[k] ?? mine[k] ?? ""])));
  }
  useEffect(() => {
    // Restore what was typed before leaving for GitHub, and show any error GitHub sent back.
    const draft = sessionStorage.getItem("profile-draft");
    if (draft) {
      // Back from connecting GitHub: continue editing.
      setForm(JSON.parse(draft));
      setEditing(true);
    }
    sessionStorage.removeItem("profile-draft");
    const back = new URLSearchParams(window.location.hash.slice(1) || window.location.search);
    const problem = back.get("error_description");
    if (problem && /already (linked|exists)/i.test(problem)) setGithubTaken(true);
    else if (problem) run(async () => { throw new Error(`GitHub: ${problem}`); });
    load().catch((e) => setLoadError(e.message));
  }, []);

  // Check for another account with the same details while the member types.
  useEffect(() => {
    if (!uid) return;
    const timer = setTimeout(async () => {
      const { data, error } = await db().rpc("taken_details", {
        p_usn: (form.usn ?? "").trim(), p_phone: (form.phone ?? "").trim(), p_college_email: (form.college_email ?? "").trim(),
      });
      setTaken(error ? [] : (data as string[]));
    }, 400);
    return () => clearTimeout(timer);
  }, [uid, form.usn, form.phone, form.college_email]);
  const labels: Record<string, string> = { usn: "USN", phone: "phone number", college_email: "college email" };

  function act(task: () => Promise<string>) {
    setNotice("");
    run(async () => setNotice(await task()));
  }
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    act(async () => {
      const v = Object.fromEntries(fields.map(([k]) => [k, (form[k] ?? "").trim()])) as Record<Key, string>;
      v.usn = v.usn.toUpperCase();
      v.college_email = v.college_email.toLowerCase();
      const missing = fields.find(([k]) => k !== "interests" && !v[k]);
      if (missing) throw new Error(`Enter your ${missing[1].toLowerCase()}.`);
      if (!/^[A-Z0-9]{8,15}$/.test(v.usn)) throw new Error("Enter a valid USN (8 to 15 letters and numbers).");
      if (!/^[6-9]\d{9}$/.test(v.phone)) throw new Error("Enter a valid 10-digit mobile number.");
      if (!validEmail(v.college_email)) throw new Error("Enter a valid college email.");
      if (!mailOk) throw new Error("Verify your college email first.");
      if (!github) throw new Error("Connect your GitHub account first.");
      if (me!.full_name) {
        if (!password) throw new Error("Enter your password to save changes.");
        const { error } = await db().auth.signInWithPassword({ email: me!.email, password });
        if (error) throw new Error("Incorrect password. Your changes were not saved.");
      }
      const { error } = await db().from("profiles").update(v).eq("id", uid).select().single();
      if (error?.code === "23505") {
        const what = error.message.includes("usn") ? "USN" : error.message.includes("phone") ? "phone number" : error.message.includes("github") ? "GitHub account" : "college email";
        throw new Error(`An account with this ${what} already exists.`);
      }
      check(error);
      setSaved(true); // Keeps the button disabled so it cannot be clicked twice.
      setTimeout(() => window.location.assign("/"), 1500);
      return "Your details are saved. Taking you to the home page…";
    });
  };

  const email = (form.college_email ?? "").trim().toLowerCase();
  const mailOk = !!email && me?.college_email_verified === email;

  const collegeOtp = (action: "send" | "check") =>
    act(async () => {
      const { data: { session } } = await db().auth.getSession();
      const res = await fetch("/api/college-otp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ action, email, code: mailCode, usn: form.usn?.trim(), phone: form.phone?.trim() }),
      });
      const { message } = await res.json();
      if (!res.ok) throw new Error(message);
      setMailSent(action === "send" ? email : "");
      setMailCode("");
      if (action === "check") await load();
      return message;
    });

  const verifyRow = (ok: boolean, sent: boolean, ready: boolean, code: string, setCode: (v: string) => void, send: () => void, confirm: () => void) =>
    ok ? (
      <span className="auth-verified" role="status">✓ Verified</span>
    ) : (
      <div className="auth-verify">
        {sent && (
          <>
            <input aria-label="Verification code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} placeholder="Enter code" value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} />
            <button type="button" className="auth-ghost" disabled={busy || code.length < 4} onClick={confirm}>Confirm</button>
          </>
        )}
        <button type="button" className="auth-ghost" disabled={busy || !ready} onClick={send}>{sent ? "Resend" : "Send code"}</button>
      </div>
    );

  const connectGithub = () =>
    act(async () => {
      sessionStorage.setItem("profile-draft", JSON.stringify(form));
      const { error } = await db().auth.linkIdentity({ provider: "github", options: { redirectTo: `${window.location.origin}/account` } });
      check(error);
      return "Opening GitHub…";
    });

  async function logout() {
    await db().auth.signOut();
    window.location.assign("/");
  }

  const cancel = () => {
    setForm(Object.fromEntries(fields.map(([k]) => [k, me?.[k] ?? ""])));
    setPassword("");
    setNotice("");
    setEditing(false);
  };

  const tabs = ["Profile", "Events", "Announcements", "Gallery"];

  return (
    <main className={styles.page}>
      <header className={styles.bar}>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="brand"><span className="brand-mark">IEI</span><span className="brand-cross">×</span><span className="brand-mark">ISTE</span></a>
        <div className="auth-actions">
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a className="auth-ghost" href="/">Home</a>
          <button className="auth-ghost" onClick={logout}>Log out</button>
        </div>
      </header>
      <div className="auth-dash">
        {loadError && <p className={styles.error} role="alert">{loadError}</p>}
        {!me && !loadError && <p>Loading…</p>}
        {me && (
          <>
            <span className={styles.eyebrow}>MEMBER DASHBOARD</span>
            <h1>Welcome, <span className="gradient-text">{me.full_name?.split(" ")[0] ?? "there"}</span></h1>
            <p>{me.email} <span className={styles.badge}>{me.membership ?? "non-member"}</span></p>
            <nav className="auth-tabs">
              {tabs.map((t) => (
                <button key={t} className={t === tab ? "active" : ""} onClick={() => { setTab(t); setNotice(""); }}>{t}</button>
              ))}
            </nav>
            {tab === "Profile" && !editing && (
              <section className="auth-panel">
                <h2>Account details</h2>
                <dl className="auth-details">
                  {fields.map(([k, label]) => (
                    <div key={k}><dt>{label.replace(" (optional)", "")}</dt><dd>{me[k] || "Not added"}</dd></div>
                  ))}
                  <div><dt>GitHub</dt><dd>{github || "Not connected"}</dd></div>
                </dl>
                <button className={styles.button} onClick={() => setEditing(true)}>Edit profile</button>
              </section>
            )}

            {tab === "Profile" && editing && (
              <section className="auth-panel">
                <h2>{me.full_name ? "Edit your details" : "Complete your profile"}</h2>
                <form className={`${styles.form} auth-grid`} onSubmit={save} noValidate>
                  {fields.map(([k, label]) =>
                    k === "year" ? (
                      <label key={k}>{label}
                        <select value={form[k] ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })}>
                          <option value="">Select</option>
                          {["1st", "2nd", "3rd", "4th"].map((y) => <option key={y}>{y}</option>)}
                        </select>
                      </label>
                    ) : (
                      <div key={k} className="auth-cell">
                        <Field
                          label={label}
                          type={k === "phone" ? "tel" : k === "college_email" ? "email" : "text"}
                          inputMode={k === "phone" ? "numeric" : undefined}
                          value={form[k] ?? ""}
                          onChange={(e) => setForm({ ...form, [k]: k === "phone" ? e.target.value.replace(/\D/g, "").slice(0, 10) : e.target.value })}
                        />
                        {k === "college_email" && verifyRow(mailOk, mailSent === email && !!email, validEmail(email) && !taken.length, mailCode, setMailCode, () => collegeOtp("send"), () => collegeOtp("check"))}
                        {taken.includes(k) && <p className={styles.error} role="alert">An account with this {labels[k]} already exists.</p>}
                      </div>
                    ),
                  )}
                  <div className="auth-cell">
                    <label>GitHub account</label>
                    {github ? (
                      <span className="auth-verified" role="status">✓ Verified: {github}</span>
                    ) : (
                      <div className="auth-verify"><button type="button" className="auth-ghost" disabled={busy || taken.length > 0} onClick={connectGithub}>Connect GitHub</button></div>
                    )}
                    {githubTaken && !github && (
                      <p className={styles.error} role="alert">An account with this GitHub account already exists. Sign in to a different account on github.com, then connect again.</p>
                    )}
                  </div>
                  {me.full_name && <Field label="Your password (to confirm changes)" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />}
                  {error && <p className={styles.error} role="alert">{error}</p>}
                  {notice && <p className="auth-ok" role="status">{notice}</p>}
                  <button className={styles.button} disabled={busy || saved || !mailOk || !github || taken.length > 0}>Save details</button>
                </form>
                {me.full_name && <button type="button" className="auth-ghost" onClick={cancel}>Cancel</button>}
              </section>
            )}

            {tab === "Events" && <Events member={me.membership === "member"} />}
            {tab === "Announcements" && <Announcements />}
            {tab === "Gallery" && <Gallery />}
          </>
        )}
      </div>
    </main>
  );
}