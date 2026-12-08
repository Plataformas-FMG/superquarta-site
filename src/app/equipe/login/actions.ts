"use server";

import { redirect } from "next/navigation";
import { adminClient } from "@/lib/supabase/admin";
import { serverClient } from "@/lib/supabase/server";
import { siteUrl } from "@/lib/format";

export type LoginState = { step: "email" | "code"; email?: string; error?: string; info?: string };

export async function sendLoginLink(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { step: "email", error: "E-mail inválido." };

  const { data: staff } = await adminClient().from("staff").select("email").ilike("email", email).maybeSingle();
  if (!staff) return { step: "email", email, error: "Esse e-mail não tá na lista da equipe. Pede pra um admin te adicionar." };

  const supabase = await serverClient();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { shouldCreateUser: true, emailRedirectTo: `${siteUrl()}/auth/confirm?next=/equipe` },
  });
  if (error) return { step: "email", email, error: `Não deu pra enviar: ${error.message}` };
  return { step: "code", email, info: "Mandamos um e-mail. Toca no link ou digita o código de 6 dígitos aqui." };
}

export async function verifyLoginCode(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const token = String(fd.get("code") ?? "").replace(/\D/g, "");
  if (token.length < 6) return { step: "code", email, error: "O código tem 6 dígitos." };
  const supabase = await serverClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) return { step: "code", email, error: "Código inválido ou expirado. Pede outro." };
  redirect("/equipe");
}

export async function loginWithPassword(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const email = String(fd.get("email") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!email || !password) return { step: "email", email, error: "Preenche e-mail e senha." };

  const { data: staff } = await adminClient().from("staff").select("email").ilike("email", email).maybeSingle();
  if (!staff) return { step: "email", email, error: "E-mail ou senha incorretos." };

  const supabase = await serverClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { step: "email", email, error: "E-mail ou senha incorretos." };
  redirect("/equipe");
}

export async function logout() {
  const supabase = await serverClient();
  await supabase.auth.signOut();
  redirect("/equipe/login");
}
