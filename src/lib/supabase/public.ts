import { createClient } from "@supabase/supabase-js";

/** Cliente anônimo, sem cookies: só lê o que o RLS libera ao público. */
export function publicClient() {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false } },
  );
}
