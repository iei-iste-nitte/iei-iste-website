"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { styles, useAction } from "../auth/ui";
import { downloadCertificate } from "@/lib/certificate";

type Ev = { id: number; title: string; event_date: string | null; fee: number };

export default function Events({ member }: { member: boolean }) {
  const [events, setEvents] = useState<Ev[]>([]);
  const [mine, setMine] = useState<{ event_id: number; attended: boolean; paid: boolean }[]>([]);
  const [idea, setIdea] = useState("");
  const [sent, setSent] = useState(false);
  const [mailNote, setMailNote] = useState("");
  const { busy, error, run } = useAction();

  async function load() {
    const [e, r] = await Promise.all([
      supabase().from("events").select("*").order("event_date"),
      supabase().from("event_registrations").select("event_id, attended, paid"),
    ]);
    const failed = e.error ?? r.error;
    if (failed) throw new Error(failed.message);
    setEvents(e.data as Ev[]);
    setMine(r.data ?? []);
  }
  useEffect(() => { run(load); }, []);

  const change = (task: () => PromiseLike<{ error: { message: string } | null }>) =>
    run(async () => {
      const { error } = await task();
      if (error) throw new Error(error.message);
      await load();
    });

  // Register first, then ask the server to email a confirmation.
  const register = (eventId: number) =>
    run(async () => {
      setMailNote("");
      const { error } = await supabase().from("event_registrations").insert({ event_id: eventId });
      if (error) throw new Error(error.message);
      await load();
      const { data: { session } } = await supabase().auth.getSession();
      const res = await fetch("/api/registration-email", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ eventId }),
      });
      const { message } = await res.json();
      setMailNote(res.ok ? message : `You are registered, but: ${message}`);
    });

  // The name on the certificate comes from the member's own profile.
  const certificate = (ev: Ev) =>
    run(async () => {
      const { data: { user } } = await supabase().auth.getUser();
      const { data, error } = await supabase().from("profiles").select("full_name").eq("id", user?.id ?? "").single();
      if (error) throw new Error(error.message);
      if (!data.full_name) throw new Error("Add your full name in the Profile tab first.");
      await downloadCertificate(data.full_name, ev.title, ev.event_date);
    });

  return (
    <section className="auth-panel">
      <h2>Events</h2>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <p>{member ? "You are a club member, so all events are free." : "You are not a club member. For paid events, pay the fee to a club coordinator, who will confirm it."}</p>
      {mailNote && <p className="auth-ok" role="status">{mailNote}</p>}
      <ul className={styles.list}>
        {events.map((ev) => {
          const reg = mine.find((r) => r.event_id === ev.id);
          return (
            <li key={ev.id}>
              <span>{ev.title}<br /><small>{ev.event_date ?? "Date to be announced"} · {member || !ev.fee ? "Free" : `₹${ev.fee}`}{reg && !member && ev.fee > 0 ? (reg.paid ? " · Paid" : " · Payment pending") : ""}</small></span>
              {reg?.attended ? <button className="auth-ghost" disabled={busy} onClick={() => certificate(ev)}>Download certificate</button> : reg?.paid ? <span className="auth-verified">✓ Registered</span> : (
                <button className="auth-ghost" disabled={busy} onClick={() => reg
                  ? change(() => supabase().from("event_registrations").delete().eq("event_id", ev.id))
                  : register(ev.id)}>
                  {reg ? "Cancel registration" : "Register"}
                </button>
              )}
            </li>
          );
        })}
      </ul>
      <form className={styles.form} onSubmit={(e) => { e.preventDefault(); setSent(false); change(async () => { const res = await supabase().from("event_suggestions").insert({ suggestion: idea.trim() }); if (!res.error) { setIdea(""); setSent(true); } return res; }); }}>
        <label>Suggest an event<span className={styles.input}><input value={idea} minLength={3} maxLength={300} required onChange={(e) => setIdea(e.target.value)} /></span></label>
        {sent && <p className="auth-ok" role="status">Suggestion sent.</p>}
        <button className={styles.button} disabled={busy}>Send suggestion</button>
      </form>
    </section>
  );
}