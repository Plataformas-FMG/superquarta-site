"use client";

import { useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { INVITERS, TEAM } from "@/lib/site";
import { IconAlert } from "@/components/icons";

const input =
  "block h-13 w-full rounded-2xl border border-line bg-paper px-4 text-[16px] text-ink placeholder:text-[#7d8bb0] focus:border-accent focus:bg-white focus:outline-none focus:ring-4 focus:ring-accent/15";
const label = "mb-1.5 block text-[14px] font-medium text-ink";

const ERR: Record<string, string> = {
  invalid_phone: "WhatsApp inválido (precisa de DDD).",
  invalid_name: "Nome completo, por favor.",
  consent_required: "Marque que a pessoa autorizou o uso dos dados.",
  forbidden: "Seu usuário não tem permissão.",
};

/**
 * Cadastro manual (portaria ou painel). Usa a mesma função do site, então não duplica pessoa.
 * Na portaria (checkIn) é obrigatório dizer quem autorizou a entrada e quem convidou.
 */
export function AddGuestForm({
  editionId, checkIn, onDone, defaultName = "",
}: { editionId: string; checkIn: boolean; onDone: () => void; defaultName?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(fd: FormData) {
    setBusy(true);
    setError("");
    const supabase = browserClient();
    const invited = String(fd.get("invited_by") ?? "").trim();
    const authorized = String(fd.get("authorized_by") ?? "").trim();
    if (checkIn && (!invited || !authorized)) {
      setBusy(false);
      return setError("Preencha quem convidou e quem autorizou a entrada.");
    }
    const { data, error } = await supabase.rpc("submit_rsvp", {
      p_edition_id: editionId,
      p_full_name: String(fd.get("full_name") ?? ""),
      p_phone: String(fd.get("phone") ?? ""),
      p_company: String(fd.get("company") ?? "") || null,
      p_invited_by: invited || null,
      p_consent: fd.get("consent") === "on",
      p_source: checkIn ? "portaria" : "manual",
      p_kind: fd.get("equipe") === "on" ? "equipe" : null,
      p_check_in: checkIn,
    });
    if (!error && authorized) {
      const id = (data as { rsvp_id: string }[] | null)?.[0]?.rsvp_id;
      if (id) {
        const { error: e2 } = await supabase.from("rsvps").update({ authorized_by: authorized }).eq("id", id);
        if (e2) console.error("[portaria] authorized_by", e2.message);
      }
    }
    setBusy(false);
    if (error) {
      const k = Object.keys(ERR).find((x) => error.message.includes(x));
      setError(k ? ERR[k] : error.message);
      return;
    }
    onDone();
  }

  return (
    <form action={submit} className="space-y-4 rounded-[28px] border border-line bg-white p-5 shadow-[0_30px_70px_-40px_rgb(11_31_69/0.45)] sm:p-6">
      <p className="text-[22px] font-medium leading-tight tracking-[-0.01em]">
        {checkIn ? <>Entrada <span className="accent-serif text-accent">fora da lista</span></> : <>Adicionar <span className="accent-serif text-accent">convidado</span></>}
      </p>
      <div>
        <label className={label} htmlFor="ag-name">Nome completo</label>
        <input id="ag-name" name="full_name" required defaultValue={defaultName} autoCapitalize="words" className={input} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="ag-phone">WhatsApp com DDD</label>
          <input id="ag-phone" name="phone" type="tel" inputMode="tel" required className={input} />
        </div>
        <div>
          <label className={label} htmlFor="ag-company">Empresa</label>
          <input id="ag-company" name="company" className={input} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className={label} htmlFor="ag-inv">Quem convidou{checkIn && " *"}</label>
          <input id="ag-inv" name="invited_by" list="ag-inviters" required={checkIn} placeholder="Nome de quem convidou" className={input} />
          <datalist id="ag-inviters">{INVITERS.map((o) => <option key={o} value={o} />)}</datalist>
        </div>
        {checkIn && (
          <div>
            <label className={label} htmlFor="ag-auth">Quem autorizou a entrada *</label>
            <input id="ag-auth" name="authorized_by" list="ag-team" required placeholder="Alguém da equipe" className={input} />
            <datalist id="ag-team">{TEAM.map((o) => <option key={o} value={o} />)}</datalist>
          </div>
        )}
      </div>
      <label className="flex items-center gap-3 text-[15px]">
        <input type="checkbox" name="equipe" className="size-5 accent-[var(--sky-950)]" /> É da equipe interna
      </label>
      <label className="flex items-start gap-3 text-[15px] leading-snug">
        <input type="checkbox" name="consent" required className="mt-0.5 size-5 shrink-0 accent-[var(--sky-950)]" />
        A pessoa autorizou o uso dos dados pelo Floripa Mil Grau e parceiros da Super Quarta.
      </label>
      {error && <p className="flex items-center gap-2 text-sm font-semibold text-danger"><IconAlert size={16} />{error}</p>}
      <div className="grid grid-cols-2 gap-2.5">
        <button type="button" onClick={onDone} className="h-12 rounded-full border border-line font-medium text-ink-soft hover:text-ink">Cancelar</button>
        <button disabled={busy} className="h-12 rounded-full bg-sky-950 font-medium text-white hover:bg-sky-900 disabled:opacity-60">
          {busy ? "Salvando…" : checkIn ? "Liberar entrada" : "Salvar"}
        </button>
      </div>
    </form>
  );
}
