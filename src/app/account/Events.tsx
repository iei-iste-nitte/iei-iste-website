"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { styles, useAction } from "../auth/ui";

type Ev = { id: number; title: string; event_date: string | null; fee: number };

export default function Events({ member }: { member: boolean }) {
  const [events, setEvents] = useState<Ev[]>([]);
  const [mine, setMine] = useState<{ event_id: number; attended: boolean; paid: boolean }[]>([]);
  const [idea, setIdea] = useState("");
  const [sent, setSent] = useState(false);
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

  return (
    <section className="auth-panel">
      <h2>Events</h2>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <p>{member ? "You are a club member, so all events are free." : "You are not a club member. For paid events, pay the fee to a club coordinator, who will confirm it."}</p>
      <ul className={styles.list}>
        {events.map((ev) => {
          const reg = mine.find((r) => r.event_id === ev.id);
          return (
            <li key={ev.id}>
              <span>{ev.title}<br /><small>{ev.event_date ?? "Date to be announced"} · {member || !ev.fee ? "Free" : `₹${ev.fee}`}{reg && !member && ev.fee > 0 ? (reg.paid ? " · Paid" : " · Payment pending") : ""}</small></span>
              {reg?.attended ? <span className="auth-verified">✓ Attended</span> : reg?.paid ? <span className="auth-verified">✓ Registered</span> : (
                <button className="auth-ghost" disabled={busy} onClick={() => change(() => reg
                  ? supabase().from("event_registrations").delete().eq("event_id", ev.id)
                  : supabase().from("event_registrations").insert({ event_id: ev.id }))}>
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
