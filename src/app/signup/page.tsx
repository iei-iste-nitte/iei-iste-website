"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { Card, Field, styles, useAction, cleanEmail, validEmail } from "../auth/ui";

export default function Signup() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [notice, setNotice] = useState("");
  const { busy, error, run } = useAction();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      const address = cleanEmail(email);
      if (verifying) {
        const { error } = await supabase().auth.verifyOtp({ email: address, token: code.trim(), type: "email" });
        if (error) throw error;
        window.location.assign("/account");
        return;
      }
      if (!validEmail(address)) throw new Error("Enter a valid email address.");
      if (password.length < 8) throw new Error("Use at least 8 characters for the password.");
      if (password !== confirm) throw new Error("The passwords do not match.");
      const { data: taken } = await supabase().rpc("college_email_taken", { check_email: address });
      if (taken) throw new Error("An account with this email already exists. Log in instead.");
      const { data, error } = await supabase().auth.signUp({ email: address, password });
      if (error) throw error;
      // Supabase returns a user with no identities when the email is already registered.
      if (data.user?.identities?.length === 0) throw new Error("This email is already registered. Log in instead.");
      if (data.session) throw new Error("Turn on 'Confirm email' in Supabase, or emails are not verified.");
      setVerifying(true);
    });
  }

  const resend = () =>
    run(async () => {
      const { error } = await supabase().auth.resend({ type: "signup", email: cleanEmail(email) });
      if (error) throw error;
      setNotice("A new code is on its way.");
    });

  return (
    <Card title={verifying ? "Check your email" : "Create your account"}>
      {verifying && <p>Enter the code we sent to {cleanEmail(email)}.</p>}
      <form className={styles.form} onSubmit={submit} noValidate>
        {verifying ? (
          <Field key="code" label="Verification code" inputMode="numeric" autoComplete="one-time-code" value={code} onChange={(e) => setCode(e.target.value)} />
        ) : (
          <>
            <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Field label="Password (8 or more characters)" type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Field label="Confirm password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
          </>
        )}
        {error && <p className={styles.error} role="alert">{error}</p>}
        {notice && <p role="status">{notice}</p>}
        <button className={styles.button} disabled={busy}>{verifying ? "Verify email" : "Sign up"}</button>
      </form>
      {verifying ? (
        <button className={styles.link} onClick={resend} disabled={busy}>Send a new code</button>
      ) : (
        <a className={styles.link} href="/login">I already have an account</a>
      )}
    </Card>
  );
}
