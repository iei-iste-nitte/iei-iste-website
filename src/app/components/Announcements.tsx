"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Field, styles, useAction } from "../auth/ui";

type Post = { id: number; title: string; message: string; created_at: string };

// The same list for everyone. Only the admin page passes "admin", which adds the form and delete buttons.
export default function Announcements({ admin = false }: { admin?: boolean }) {
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const { busy, error, run } = useAction();

  async function load() {
    const { data, error } = await supabase().from("announcements").select("*").order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    setPosts(data as Post[]);
  }
  useEffect(() => { run(async () => { await load(); }); }, []);

  const add = (e: React.FormEvent) => {
    e.preventDefault();
    run(async () => {
      if (!title.trim() || !message.trim()) throw new Error("Enter a title and a message.");
      const { error } = await supabase().from("announcements").insert({ title: title.trim(), message: message.trim() });
      if (error) throw new Error(error.message);
      setTitle("");
      setMessage("");
      await load();
    });
  };

  const remove = (id: number) =>
    run(async () => {
      const { error } = await supabase().from("announcements").delete().eq("id", id);
      if (error) throw new Error(error.message);
      await load();
    });

  return (
    <>
      {admin && (
        <form className={styles.form} onSubmit={add} noValidate>
          <Field label="Title" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
          <Field label="Message" value={message} maxLength={2000} onChange={(e) => setMessage(e.target.value)} />
          <button className={styles.button} disabled={busy}>Post announcement</button>
        </form>
      )}
      {error && <p className={styles.error} role="alert">{error}</p>}
      <ul className={styles.list}>
        {!posts && !error && <li>Loading…</li>}
        {posts && !posts.length && <li>No announcements yet.</li>}
        {posts?.map((p) => (
          <li key={p.id}>
            <span><b>{p.title}</b><br />{p.message}<br /><small>{new Date(p.created_at).toLocaleDateString("en-IN")}</small></span>
            {admin && <button className="auth-ghost" disabled={busy} onClick={() => remove(p.id)}>Delete</button>}
          </li>
        ))}
      </ul>
    </>
  );
}