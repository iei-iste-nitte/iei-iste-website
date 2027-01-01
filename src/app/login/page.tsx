"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, Field, styles, useAction, cleanEmail, validEmail } from "../auth/ui";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { busy, error, run } = useAction();

  // Already logged in: go straight to the account page.
  useEffect(() => {
    try {
      supabase().auth.getSession().then(({ data }) => {
        if (data.session) window.location.replace("/account");
      });
    } catch {
      // Keys missing: the form shows the message on submit.
    }
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      if (!validEmail(cleanEmail(email))) throw new Error("Enter a valid email address.");
      if (!password) throw new Error("Enter your password.");
      const { error } = await supabase().auth.signInWithPassword({ email: cleanEmail(email), password });
      if (error?.code === "email_not_confirmed")
        throw new Error("Your email is not verified. Sign up again with it to get a new code.");
      if (error?.code === "invalid_credentials")
        throw new Error("Invalid email or password. Try again, or use Forgot password.");
      if (error?.code === "user_banned") throw new Error("Your account has been disabled. Contact the club admin.");
      if (error) throw error;
      // Home page for members; only an unfinished profile goes to the account page.
      const { data: { user } } = await supabase().auth.getUser();
      const { data: profile } = await supabase().from("profiles").select("full_name, role").eq("id", user!.id).single();
      window.location.assign(profile?.role === "admin" ? "/admin" : profile?.full_name ? "/" : "/account");
    });
  }

  return (
    <Card title="Welcome back">
      <form className={styles.form} onSubmit={submit} noValidate>
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        {error && <p className={styles.error} role="alert">{error}</p>}
        <button className={styles.button} disabled={busy}>Log in</button>
      </form>
      <p><a className={styles.link} href="/forgot-password">Forgot password?</a></p>
      <p><a className={styles.link} href="/signup">Create an account</a></p>
    </Card>
  );
}
