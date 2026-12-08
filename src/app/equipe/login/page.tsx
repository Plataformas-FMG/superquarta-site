"use client";

import Image from "next/image";
import { useActionState } from "react";
import { sendLoginLink, verifyLoginCode, type LoginState } from "./actions";
import { IconAlert } from "@/components/icons";

const input =
  "block h-14 w-full rounded-xl border border-white/20 bg-white/[0.06] px-4 text-[16px] text-white placeholder:text-mist/70 focus:border-blue focus:outline-none focus:ring-4 focus:ring-blue/25";
const button =
  "flex h-14 w-full items-center justify-center rounded-xl bg-blue text-[17px] font-extrabold text-white active:scale-[0.98] disabled:opacity-60";

export default function LoginPage() {
  const [sent, send, sending] = useActionState<LoginState, FormData>(sendLoginLink, { step: "email" });
  const [verified, verify, verifying] = useActionState<LoginState, FormData>(verifyLoginCode, { step: "code" });
  const codeStep = sent.step === "code";

  return (
    <main className="mx-auto flex min-h-svh max-w-sm flex-col justify-center px-5 py-10">
      <Image src="/img/logo-super-quarta.webp" alt="Super Quarta" width={900} height={438} className="mx-auto h-auto w-52" priority />
      <h1 className="mt-8 text-center text-2xl font-black uppercase">Área da equipe</h1>

      {!codeStep ? (
        <form action={send} className="mt-6 space-y-3">
          <label htmlFor="email" className="block text-[15px] font-bold">Teu e-mail</label>
          <input id="email" name="email" type="email" inputMode="email" autoComplete="email" required defaultValue={sent.email} className={input} placeholder="voce@email.com" />
          {sent.error && <p className="flex items-center gap-2 text-[15px] font-semibold text-[#ff8a8e]"><IconAlert size={18} />{sent.error}</p>}
          <button className={button} disabled={sending}>{sending ? "Enviando…" : "Receber link de acesso"}</button>
          <p className="text-center text-[13px] text-mist">Sem senha: a gente te manda um link e um código por e-mail.</p>
        </form>
      ) : (
        <form action={verify} className="mt-6 space-y-3">
          <p className="rounded-xl border border-blue/40 bg-blue/10 p-4 text-[15px] leading-snug">{sent.info}</p>
          <input type="hidden" name="email" value={sent.email} />
          <label htmlFor="code" className="block text-[15px] font-bold">Código</label>
          <input id="code" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={8} required className={`${input} tabular text-center text-2xl tracking-[0.4em]`} placeholder="000000" />
          {verified.error && <p className="flex items-center gap-2 text-[15px] font-semibold text-[#ff8a8e]"><IconAlert size={18} />{verified.error}</p>}
          <button className={button} disabled={verifying}>{verifying ? "Entrando…" : "Entrar"}</button>
        </form>
      )}
    </main>
  );
}
