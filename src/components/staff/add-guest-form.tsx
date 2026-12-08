"use client";

import { useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { IconAlert } from "@/components/icons";

const input =
  "block h-13 w-full rounded-xl border border-[#c9d5ef] bg-white px-4 py-3 text-[16px] focus:border-blue focus:outline-none focus:ring-4 focus:ring-blue/20";

const ERR: Record<string, string> = {
  invalid_phone: "WhatsApp inválido (precisa de DDD).",
  invalid_name: "Nome completo, por favor.",
  consent_required: "Marque que a pessoa autorizou o uso dos dados.",
  forbidden: "Teu usuário não tem permissão.",
};

/** Cadastro manual (portaria ou painel). Usa a mesma função do site, então não duplica pessoa. */
export function AddGuestForm({
  editionId, checkIn, onDone, defaultName = "",
}: { editionId: string; checkIn: boolean; onDone: () => void; defaultName?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(fd: FormData) {
    setBusy(true);
    setError("");
    const { error } = await browserClient().rpc("submit_rsvp", {
      p_edition_id: editionId,
      p_full_name: String(fd.get("full_name") ?? ""),
      p_phone: String(fd.get("phone") ?? ""),
      p_company: String(fd.get("company") ?? "") || null,
      p_invited_by: String(fd.get("invited_by") ?? "") || null,
      p_consent: fd.get("consent") === "on",
      p_source: checkIn ? "portaria" : "manual",
      p_kind: fd.get("equipe") === "on" ? "equipe" : null,
      p_check_in: checkIn,
    });
    setBusy(false);
    if (error) {
      const k = Object.keys(ERR).find((x) => error.message.includes(x));
      setError(k ? ERR[k] : error.message);
      return;
    }
    onDone();
  }

  return (
    <form action={submit} className="space-y-3 rounded-2xl border-2 border-blue/40 bg-white p-4">
      <p className="text-[17px] font-black">{checkIn ? "Adicionar e marcar chegada" : "Adicionar convidado"}</p>
      <input name="full_name" placeholder="Nome completo" required defaultValue={defaultName} autoCapitalize="words" className={input} />
      <input name="phone" type="tel" inputMode="tel" placeholder="WhatsApp com DDD" required className={input} />
      <input name="company" placeholder="Empresa" className={input} />
      <input name="invited_by" placeholder="Quem convidou" className={input} />
      <label className="flex items-center gap-3 text-[15px]">
        <input type="checkbox" name="equipe" className="size-5 accent-[var(--blue-strong)]" /> É da equipe interna
      </label>
      <label className="flex items-start gap-3 text-[15px] leading-snug">
        <input type="checkbox" name="consent" required className="mt-0.5 size-5 shrink-0 accent-[var(--blue-strong)]" />
        A pessoa autorizou o uso dos dados pelo Floripa Mil Grau e parceiros da Super Quarta.
      </label>
      {error && <p className="flex items-center gap-2 text-sm font-semibold text-danger"><IconAlert size={16} />{error}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onDone} className="h-12 rounded-xl border border-[#c9d5ef] font-bold text-ink-soft">Cancelar</button>
        <button disabled={busy} className="h-12 rounded-xl bg-blue font-extrabold text-white disabled:opacity-60">{busy ? "Salvando…" : "Salvar"}</button>
      </div>
    </form>
  );
}
