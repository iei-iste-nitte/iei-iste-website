"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/supabase";

/**
 * Both links are in the page; CSS shows the right one. A small script in layout.tsx
 * sets data-auth before the page is drawn, so there is no "Log in" flash.
 */
export default function AuthLink({ onClick }: { onClick?: () => void }) {
  useEffect(() => {
    try {
      const { data } = supabase().auth.onAuthStateChange((_event, session) => {
        document.documentElement.dataset.auth = session ? "in" : "out";
      });
      return () => data.subscription.unsubscribe();
    } catch {
      // Keys not set up yet: keep showing "Log in".
    }
  }, []);

  return (
    <>
      <a className="auth-nav auth-when-out" href="/login" onClick={onClick}>Log in</a>
      <a className="auth-nav auth-when-in" href="/account" onClick={onClick}>My account</a>
    </>
  );
}
