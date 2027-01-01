"use client";

import { useRef, useState } from "react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAuthClient } from "@/lib/supabase";
import { Card, Field, styles, useAction, cleanEmail, validEmail } from "../auth/ui";

export default function ForgotPassword() {
  const [step, setStep] = useState<"email" | "code" | "password" | "done">("email");
  const [email, setEmail] = useState("");
  const [value, setValue] = useState("");
  const [confirm, setConfirm] = useState("");
  const { busy, error, run } = useAction();
  // Separate client that saves nothing, so an unfinished reset never leaves anyone logged in.
  const ref = useRef<SupabaseClient>(undefined);
  const client = () => (ref.current ??= createAuthClient(false));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    run(async () => {
      if (step === "email") {
        if (!validEmail(cleanEmail(email))) throw new Error("Enter a valid email address.");
        const { data: exists, error: checkError } = await client().rpc("email_exists", { check_email: cleanEmail(email) });
        if (checkError) throw new Error("Could not check this email. Run supabase/email_exists.sql in Supabase.");
        if (!exists) throw new Error("No account found with this email. Check the spelling or create an account.");
        const { error } = await client().auth.resetPasswordForEmail(cleanEmail(email));
        if (error) throw error;
        setStep("code");
      } else if (step === "code") {
        const { error } = await client().auth.verifyOtp({ email: cleanEmail(email), token: value.trim(), type: "recovery" });
        if (error) throw error;
        setValue("");
        setStep("password");
      } else {
        if (value.length < 8) throw new Error("Use at least 8 characters for the password.");
        if (value !== confirm) throw new Error("The passwords do not match.");
        const { error } = await client().auth.updateUser({ password: value });
        if (error) throw error;
        await client().auth.signOut();
        setStep("done");
      }
    });
  }

  return (
    <Card title="Reset your password">
      {step === "code" && <p>We sent a code to {cleanEmail(email)}.</p>}
      {step === "done" ? (
        <p>Your password is changed.</p>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          {step === "email" && <Field key="e" label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
          {step === "code" && <Field key="c" label="Reset code" inputMode="numeric" autoComplete="one-time-code" value={value} onChange={(e) => setValue(e.target.value)} />}
          {step === "password" && (
            <>
              <Field key="p" label="New password" type="password" autoComplete="new-password" value={value} onChange={(e) => setValue(e.target.value)} />
              <Field label="Confirm new password" type="password" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} />
            </>
          )}
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.button} disabled={busy}>
            {step === "email" ? "Send code" : step === "code" ? "Verify code" : "Save new password"}
          </button>
        </form>
      )}
      <p>
        <a className={styles.link} href="/login">Back to log in</a>
        {step === "email" && <> · <a className={styles.link} href="/signup">Create an account</a></>}
      </p>
    </Card>
  );
}
