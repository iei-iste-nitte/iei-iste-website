"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Field, styles, useAction } from "../auth/ui";
import Announcements from "../components/Announcements";
import Gallery from "../components/Gallery";
import ReminderButton from "../components/ReminderButton";

type Member = Record<"id" | "email" | "role" | "membership", string> & { disabled: boolean } & Record<string, any>;
type Ev = { id: number; title: string; event_date: string | null; fee: number };
type Reg = { user_id: string; event_id: number; attended: boolean; paid: boolean };
type Idea = { id: number; user_id: string; suggestion: string };
const columns = ["full_name", "membership", "usn", "phone", "email", "college_email", "college", "branch", "year", "github_username", "interests"];
const tabs = ["Overview", "Users", "Events", "Suggestions", "Announcements", "Gallery"];

export default function Admin() {
  const [ready, setReady] = useState(false);
  const [tab, setTab] = useState(tabs[0]);
  const [members, setMembers] = useState<Member[]>([]);
  const [events, setEvents] = useState<Ev[]>([]);
  const [regs, setRegs] = useState<Reg[]>([]);
  const [ideas, setIdeas] = useState<Idea[]>([]);
  const [search, setSearch] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [fee, setFee] = useState("");
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState("");
  const { busy, error, run } = useAction();
  const db = () => supabase();

  async function load() {
    const { data: { user } } = await db().auth.getUser();
    if (!user) return window.location.replace("/login");
    const [p, e, r, i] = await Promise.all([
      db().from("profiles").select("*"),
      db().from("events").select("*").order("event_date"),
      db().from("event_registrations").select("*"),
      db().from("event_suggestions").select("*").order("created_at", { ascending: false }),
    ]);
    const failed = p.error ?? e.error ?? r.error ?? i.error;
    if (failed) throw new Error(failed.message);
    const all = p.data as Member[];
    // The database also enforces this; members only ever receive their own rows.
    if (all.find((m) => m.id === user.id)?.role !== "admin") return window.location.replace("/account");
    setMembers(all.filter((m) => m.role !== "admin"));
    setEvents(e.data as Ev[]);
    setRegs(r.data as Reg[]);
    setIdeas(i.data as Idea[]);
    setReady(true);
  }
  useEffect(() => { run(async () => { await load(); }); }, []);

  const change = (task: () => PromiseLike<{ error: { message: string; code?: string } | null }>) =>
    run(async () => {
      const { error } = await task();
      if (error) throw new Error(error.code === "23505" ? "An event with this name already exists." : error.message);
      await load();
    });

  const name = (id: string) => {
    const m = members.find((x) => x.id === id);
    return m ? `${m.full_name ?? m.email}${m.usn ? ` (${m.usn})` : ""}` : "Unknown";
  };
  const shown = members.filter((m) => columns.some((c) => m[c]?.toLowerCase().includes(query.toLowerCase())));
  const person = members.find((m) => m.id === picked);

  const find = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim().toLowerCase();
    setQuery(q);
    const hits = members.filter((m) => columns.some((c) => m[c]?.toLowerCase().includes(q)));
    setPicked(q && hits.length === 1 ? hits[0].id : "");
  };

  const act = (id: string, action: string) =>
    run(async () => {
      const { data: { session } } = await db().auth.getSession();
      const res = await fetch("/api/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ id, action }),
      });
      const { message } = await res.json();
      if (!res.ok) throw new Error(message);
      if (action === "remove") setPicked("");
      await load();
    });

  // Destructive buttons need a second click.
  const twice = (e: React.MouseEvent<HTMLButtonElement>, task: () => void) => {
    const b = e.currentTarget;
    if (b.dataset.sure) return task();
    b.dataset.sure = "1";
    b.textContent = "Click again to confirm";
  };

  function download() {
    // A leading apostrophe stops spreadsheet apps from running typed text as a formula.
    const cell = (v: string | null) => `"${(v ?? "").replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const csv = [columns.join(","), ...shown.map((m) => columns.map((c) => cell(m[c])).join(","))].join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "members.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function logout() {
    await db().auth.signOut();
    window.location.assign("/");
  }

  return (
    <main className={styles.page}>
      <header className={styles.bar}>
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/" className="brand"><span className="brand-mark">IEI</span><span className="brand-cross">×</span><span className="brand-mark">ISTE</span></a>
        <button className="auth-ghost" onClick={logout}>Log out</button>
      </header>
      <div className="auth-dash">
        <span className={styles.eyebrow}>ADMIN PANEL</span>
        <h1>Club <span className="gradient-text">management</span></h1>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {!ready ? !error && <p>Loading…</p> : (
          <>
            <nav className="auth-tabs">
              {tabs.map((t) => <button key={t} className={t === tab ? "active" : ""} onClick={() => setTab(t)}>{t}</button>)}
            </nav>
            <section className="auth-panel">
              {tab === "Overview" && (
                <dl className="auth-details">
                  {[["Users", members.length], ["Members", members.filter((m) => m.membership === "member").length], ["Non-members", members.filter((m) => m.membership !== "member").length], ["Disabled", members.filter((m) => m.disabled).length], ["Completed profiles", members.filter((m) => m.full_name).length], ["Events", events.length], ["Registrations", regs.length], ["Attended", regs.filter((r) => r.attended).length], ["Suggestions", ideas.length]].map(([label, n]) => (
                    <div key={label}><dt>{label}</dt><dd>{n}</dd></div>
                  ))}
                </dl>
              )}

              {tab === "Users" && (
                <>
                  <form className={styles.form} onSubmit={find} noValidate>
                    <Field label="Search by name, USN, branch, email…" value={search} onChange={(e) => setSearch(e.target.value)} />
                    <button className={styles.button}>Search</button>
                  </form>
                  {person && (
                    <div key={person.id}>
                      <h2>{person.full_name ?? person.email}</h2>
                      <dl className="auth-details">
                        {[...columns.slice(1), "created_at"].map((c) => (
                          <div key={c}><dt>{c.replace(/_/g, " ")}</dt><dd>{(c === "created_at" ? person[c]?.slice(0, 10) : person[c]) || "Not added"}</dd></div>
                        ))}
                        <div><dt>status</dt><dd>{person.disabled ? "Disabled" : "Active"}</dd></div>
                        <div><dt>events</dt><dd>{regs.filter((r) => r.user_id === person.id).map((r) => events.find((ev) => ev.id === r.event_id)?.title).join(", ") || "None"}</dd></div>
                      </dl>
                      <div className="auth-verify">
                        <button className="auth-ghost" disabled={busy} onClick={() => act(person.id, person.membership === "member" ? "non-member" : "member")}>{person.membership === "member" ? "Make non-member" : "Make member"}</button>
                        <button key={String(person.disabled)} className="auth-ghost" disabled={busy} onClick={(e) => twice(e, () => act(person.id, person.disabled ? "enable" : "disable"))}>{person.disabled ? "Enable account" : "Disable account"}</button>
                        <button className="auth-ghost" disabled={busy} onClick={(e) => twice(e, () => act(person.id, "remove"))}>Remove user</button>
                        <button className="auth-ghost" onClick={() => setPicked("")}>Close</button>
                      </div>
                    </div>
                  )}
                  <button className="auth-ghost" onClick={download}>Download CSV ({shown.length})</button>
                  <ul className={styles.list}>
                    {!shown.length && <li>No user found.</li>}
                    {shown.map((m) => (
                      <li key={m.id}>
                        <span><b>{m.full_name ?? "Profile not completed"}</b><br />{[m.usn, m.email, m.membership, m.disabled && "disabled"].filter(Boolean).join(" · ")}</span>
                        <button className="auth-ghost" onClick={() => setPicked(m.id)}>View details</button>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              {tab === "Events" && (
                <>
                  <form className={styles.form} onSubmit={(e) => { e.preventDefault(); if (title.trim()) change(() => db().from("events").insert({ title: title.trim(), event_date: date || null, fee: Number(fee) || 0 })).then(() => { setTitle(""); setDate(""); setFee(""); }); }}>
                    <Field label="Event name" value={title} onChange={(e) => setTitle(e.target.value)} />
                    <Field label="Date" type="date" required={false} value={date} onChange={(e) => setDate(e.target.value)} />
                    <Field label="Fee for non-members (₹, 0 = free)" type="number" min={0} required={false} value={fee} onChange={(e) => setFee(e.target.value)} />
                    <button className={styles.button} disabled={busy}>Add event</button>
                  </form>
                  {events.map((ev) => {
                    const list = regs.filter((r) => r.event_id === ev.id);
                    return (
                      <details key={ev.id}>
                        <summary>{ev.title} · {ev.event_date ?? "date not set"} · ₹{ev.fee} for non-members · {list.length} registered</summary>
                        <label>Fee ₹ <input type="number" min={0} defaultValue={ev.fee} onBlur={(e) => { const value = Math.max(0, Math.round(Number(e.target.value))); if (value !== ev.fee) change(() => db().from("events").update({ fee: value }).eq("id", ev.id)); }} /></label>
                        <ul className={styles.list}>
                          {list.map((r) => (
                            <li key={r.user_id}>
                              <span>{name(r.user_id)}</span>
                              {ev.fee > 0 && members.find((m) => m.id === r.user_id)?.membership !== "member" && (
                                <label><input type="checkbox" checked={r.paid} disabled={busy} onChange={() => change(() => db().from("event_registrations").update({ paid: !r.paid }).eq("user_id", r.user_id).eq("event_id", ev.id))} /> Paid</label>
                              )}
                              <label><input type="checkbox" checked={r.attended} disabled={busy} onChange={() => change(() => db().from("event_registrations").update({ attended: !r.attended }).eq("user_id", r.user_id).eq("event_id", ev.id))} /> Attended</label>
                            </li>
                          ))}
                        </ul>
                        <ReminderButton eventId={ev.id} />
                        <button className="auth-ghost" disabled={busy} onClick={(e) => { const b = e.currentTarget; if (b.dataset.sure) change(() => db().from("events").delete().eq("id", ev.id)); else { b.dataset.sure = "1"; b.textContent = "Click again to delete"; } }}>Delete event</button>
                      </details>
                    );
                  })}
                </>
              )}

              {tab === "Announcements" && <Announcements admin />}
              {tab === "Gallery" && <Gallery admin />}

              {tab === "Suggestions" && (
                <ul className={styles.list}>
                  {!ideas.length && <li>No suggestions yet.</li>}
                  {ideas.map((i) => (
                    <li key={i.id}>
                      <span>{i.suggestion}<br /><small>{name(i.user_id)}</small></span>
                      <button className="auth-ghost" disabled={busy} onClick={() => change(() => db().from("event_suggestions").delete().eq("id", i.id))}>Remove</button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}