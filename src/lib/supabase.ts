import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
let client: SupabaseClient | undefined;

export function createAuthClient(persist = true) {
  if (!url || !key) throw new Error("Login is not set up yet. Add the keys to .env.local.");
  return createClient(url, key, persist ? undefined : {
    auth: { persistSession: false, autoRefreshToken: false, storageKey: "password-reset" },
  });
}

export const supabase = () => (client ??= createAuthClient());
