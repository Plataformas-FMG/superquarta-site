import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { serverClient } from "@/lib/supabase/server";

/** Retorno do link mágico. Aceita token_hash (funciona em qualquer aparelho) ou code (PKCE). */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const next = searchParams.get("next")?.startsWith("/") ? searchParams.get("next")! : "/equipe";
  const supabase = await serverClient();

  const tokenHash = searchParams.get("token_hash");
  const type = (searchParams.get("type") ?? "email") as EmailOtpType;
  const code = searchParams.get("code");

  const { error } = tokenHash
    ? await supabase.auth.verifyOtp({ token_hash: tokenHash, type })
    : code
      ? await supabase.auth.exchangeCodeForSession(code)
      : { error: new Error("sem token") };

  if (error) return NextResponse.redirect(`${origin}/equipe/login?erro=link`);
  return NextResponse.redirect(`${origin}${next}`);
}
