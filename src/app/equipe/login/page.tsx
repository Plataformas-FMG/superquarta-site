"use client";

import Image from "next/image";
import { useActionState, useState } from "react";
import { loginWithPassword, sendLoginLink, verifyLoginCode, type LoginState } from "./actions";
import { IconAlert } from "@/components/icons";

const input =
  "block h-14 w-full rounded-xl border border-white/20 bg-white/[0.06] px-4 text-[16px] text-white placeholder:text-mist/70 focus:border-blue focus:outline-none focus:ring-4 focus:ring-blue/25";
const button =
  "flex h-14 w-full items-center justify-center rounded-xl bg-blue text-[17px] font-extrabold text-white active:scale-[0.98] disabled:opacity-60";
const linkBtn = "mx-auto block text-center text-[14px] font-semibold text-mist underline underline-offset-4";

function ErrorLine({ msg }: { msg?: string }) {
  if (!msg) return null;
  return <p className="flex items-center gap-2 text-[15px] font-semibold text-[#ff8a8e]"><IconAlert size={18} />{msg}</p>;
}

export default function LoginPage() {
  const [mode, setMode] = useState<"senha" | "codigo">("senha");
  const [pw, loginPw, loggingIn] = useActionState<LoginState, FormData>(loginWithPassword, { step: "email" });
  const [sent, send, sending] = useActionState<LoginState, FormData>(sendLoginLink, { step: "email" });
  const [verified, verify, verifying] = useActionState<LoginState, FormData>(verifyLoginCode, { step: "code" });
  const codeStep = sent.step === "code";

  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center px-5 py-10">
      <Image src="/img/logo-super-quarta.webp" alt="Super Quarta" width={900} height={438} className="mx-auto h-auto w-52" priority />
      <h1 className="mt-8 text-center text-2xl font-black uppercase">Área da equipe</h1>

      {mode === "senha" ? (
        <form action={loginPw} className="mt-6 space-y-3">
          <label htmlFor="email" className="block text-[15px] font-bold">Seu e-mail</label>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={pw.email} className={input} placeholder="voce@email.com" />
          <label htmlFor="password" className="block text-[15px] font-bold">Senha</label>
          <input id="password" name="password" type="password" autoComplete="current-password" required className={input} />
          <ErrorLine msg={pw.error} />
          <button className={button} disabled={loggingIn}>{loggingIn ? "Entrando…" : "Entrar"}</button>
          <button type="button" onClick={() => setMode("codigo")} className={linkBtn}>Entrar com código por e-mail</button>
        </form>
      ) : !codeStep ? (
        <form action={send} className="mt-6 space-y-3">
          <label htmlFor="email" className="block text-[15px] font-bold">Seu e-mail</label>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={sent.email} className={input} placeholder="voce@email.com" />
          <ErrorLine msg={sent.error} />
          <button className={button} disabled={sending}>{sending ? "Enviando…" : "Receber link de acesso"}</button>
          <button type="button" onClick={() => setMode("senha")} className={linkBtn}>Entrar com senha</button>
        </form>
      ) : (
        <form action={verify} className="mt-6 space-y-3">
          <p className="rounded-xl border border-blue/40 bg-blue/10 p-4 text-[15px] leading-snug">{sent.info}</p>
          <input type="hidden" name="email" value={sent.email} />
          <label htmlFor="code" className="block text-[15px] font-bold">Código</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required className={`${input} tabular text-center text-2xl tracking-[0.4em]`} placeholder="000000" />
          <ErrorLine msg={verified.error} />
          <button className={button} disabled={verifying}>{verifying ? "Entrando…" : "Entrar"}</button>
        </form>
      )}
    </main>
  );
}
