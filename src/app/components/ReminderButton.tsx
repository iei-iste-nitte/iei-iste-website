"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

export default function ReminderButton({ eventId }: { eventId: number }) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const send = async () => {
    setBusy(true);
    setNote("Sending…");
    try {
      const { data: { session } } = await supabase().auth.getSession();
      const res = await fetch("/api/reminder-email", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${session?.access_token}` },
        body: JSON.stringify({ eventId }),
      });
      const { message } = await res.json();
      setNote(message);
    } catch {
      setNote("Could not send the reminder.");
    }
    setBusy(false);
  };

  return (
    <p>
      <button type="button" className="auth-ghost" disabled={busy} onClick={send}>Send reminder</button> {note}
    </p>
  );
}