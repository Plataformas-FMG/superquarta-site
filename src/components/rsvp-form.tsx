"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { submitRsvp, type RsvpState } from "@/app/actions/rsvp";
import { IconAlert, IconArrowRight } from "@/components/icons";
import { INVITERS, INVITER_OTHER } from "@/lib/site";

type Props = { editionId: string; editionSlug: string; editionNumber: number; open: boolean };

const CONSENT =
  "Aceito que meus dados sejam utilizados pelo Floripa Mil Grau e parceiros relacionados à Super Quarta.";

function maskPhone(v: string) {
  const d = v.replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "").slice(0, 11);
  if (d.length <= 2) return d.length ? `(${d}` : "";
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

const inputCls =
  "block w-full h-14 rounded-2xl border border-line bg-paper px-4 text-[16px] text-ink placeholder:text-[#7d8bb0] " +
  "transition-[border-color,box-shadow] duration-200 focus:border-accent focus:bg-white focus:outline-none focus:ring-4 focus:ring-accent/15 " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/15";

function Field({
  label, hint, error, children, htmlFor,
}: { label: string; hint?: string; error?: string; children: React.ReactNode; htmlFor: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[15px] font-medium text-ink">
        {label}
        {hint && <span className="ml-1.5 font-medium text-ink-soft">{hint}</span>}
      </label>
      {children}
      {error && (
        <p id={`${htmlFor}-err`} className="flex items-center gap-1.5 text-sm font-semibold text-danger">
          <IconAlert size={16} /> {error}
        </p>
      )}
    </div>
  );
}

export function RsvpForm({ editionId, editionSlug, editionNumber, open }: Props) {
  const [state, action, pending] = useActionState<RsvpState, FormData>(submitRsvp, {});
  const [phone, setPhone] = useState("");
  const startedRef = useRef<HTMLInputElement>(null);
  const mountedAt = useRef(0);
  const invitedRef = useRef<HTMLSelectElement>(null);
  const invitedOtherRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // anti-robô: marca quando o formulário apareceu (relógio do próprio navegador, sem depender do servidor)
    mountedAt.current = performance.now();
    // link de convite: superquarta.../?convite=Clen
    const c = new URLSearchParams(window.location.search).get("convite")?.trim().slice(0, 60);
    if (c && invitedRef.current && !invitedRef.current.value) {
      const match = INVITERS.find((o) => o.localeCompare(c, "pt-BR", { sensitivity: "base" }) === 0);
      invitedRef.current.value = match ?? INVITER_OTHER;
      if (!match && invitedOtherRef.current) invitedOtherRef.current.value = c;
    }
  }, []);

  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};

  if (!open) {
    return (
      <div className="rounded-2xl bg-paper p-6 text-ink">
        <p className="text-lg font-bold">As confirmações dessa edição estão fechadas.</p>
        <p className="mt-2 text-ink-soft">Fala com quem te convidou pra ver se ainda tem lugar.</p>
      </div>
    );
  }

  return (
    <form
      action={action}
      // tempo de preenchimento medido na hora do envio: sobrevive ao reset do formulário depois de um erro
      onSubmit={() => { if (startedRef.current) startedRef.current.value = String(Math.round(performance.now() - mountedAt.current)); }}
      className="space-y-5 rounded-[28px] border border-line bg-white p-5 text-ink shadow-[0_30px_70px_-40px_rgb(11_31_69/0.45)] sm:p-8" noValidate>
      <input type="hidden" name="edition_id" value={editionId} />
      <input type="hidden" name="edition_slug" value={editionSlug} />
      <input type="hidden" name="edition_number" value={editionNumber} />
      <input type="hidden" name="t" ref={startedRef} defaultValue="" />
      {/* honeypot: humano não vê, robô preenche */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Não preencha <input type="text" name="sq_extra" tabIndex={-1} autoComplete="off" data-1p-ignore data-lpignore="true" />
        </label>
      </div>

      <Field label="Quem te convidou?" htmlFor="invited_by" error={fe.invited_by}>
        <div className="group space-y-2">
          <select
            id="invited_by" name="invited_by" ref={invitedRef} required aria-invalid={!!fe.invited_by}
            defaultValue={v.invited_by ? (INVITERS.includes(v.invited_by) ? v.invited_by : INVITER_OTHER) : ""}
            className={`${inputCls} appearance-none bg-[url("data:image/svg+xml,%3Csvg%20xmlns='http://www.w3.org/2000/svg'%20width='20'%20height='20'%20viewBox='0%200%2024%2024'%20fill='none'%20stroke='%2355678a'%20stroke-width='2'%3E%3Cpath%20d='m6%209%206%206%206-6'/%3E%3C/svg%3E")] bg-[position:right_1rem_center] bg-no-repeat pr-11 invalid:text-[#7d8bb0]`}
          >
            <option value="" disabled>Escolha um nome</option>
            {INVITERS.map((o) => <option key={o} value={o}>{o}</option>)}
            <option value={INVITER_OTHER}>Outra pessoa</option>
          </select>
          <input
            name="invited_by_other" ref={invitedOtherRef} aria-label="Nome de quem te convidou"
            defaultValue={v.invited_by && !INVITERS.includes(v.invited_by) ? v.invited_by : undefined}
            className={`${inputCls} hidden group-has-[option[value=outro]:checked]:block`}
            placeholder="Nome de quem te convidou" autoComplete="off"
          />
        </div>
      </Field>

      <Field label="Nome completo" htmlFor="full_name" error={fe.full_name}>
        <input
          id="full_name" name="full_name" className={inputCls} placeholder="Seu nome completo"
          autoComplete="name" autoCapitalize="words" defaultValue={v.full_name} aria-invalid={!!fe.full_name} required
        />
      </Field>

      <Field label="WhatsApp" htmlFor="phone" error={fe.phone}>
        <input
          id="phone" name="phone" type="tel" inputMode="tel" className={`${inputCls} tabular`}
          placeholder="(48) 99999-9999" autoComplete="tel-national" value={phone}
          onChange={(e) => setPhone(maskPhone(e.target.value))} aria-invalid={!!fe.phone} required
        />
      </Field>

      <Field label="Instagram" htmlFor="instagram">
        <div className="relative">
          <span className="pointer-events-none absolute inset-y-0 left-4 flex items-center text-[16px] font-semibold text-ink-soft">@</span>
          <input
            id="instagram" name="instagram" className={`${inputCls} pl-9`} placeholder="seuperfil"
            autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue={v.instagram}
          />
        </div>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Empresa" htmlFor="company">
          <input id="company" name="company" className={inputCls} placeholder="Onde você trabalha" autoComplete="organization" defaultValue={v.company} />
        </Field>
        <Field label="Cargo" htmlFor="job_title">
          <input id="job_title" name="job_title" className={inputCls} placeholder="Ex.: sócio, diretor" autoComplete="organization-title" defaultValue={v.job_title} />
        </Field>
      </div>

      <Field label="Quem você convidaria pra Super Quarta?" hint="(opcional)" htmlFor="would_invite">
        <textarea
          id="would_invite" name="would_invite" rows={2} defaultValue={v.would_invite}
          className={`${inputCls} h-auto min-h-[88px] py-3.5 leading-snug`} placeholder="Nome e, se quiser, o contato"
        />
      </Field>

      <div>
        <label
          className={`flex cursor-pointer items-start gap-3.5 rounded-2xl border bg-paper p-4 transition-colors has-[:checked]:border-accent has-[:checked]:bg-[#eaf4ff] ${fe.consent ? "border-danger" : "border-line"}`}
        >
          <input
            type="checkbox" name="consent" required defaultChecked={false}
            className="mt-0.5 size-6 shrink-0 accent-[var(--blue-strong)]" aria-invalid={!!fe.consent}
          />
          <span className="text-[15px] leading-snug text-ink">{CONSENT}</span>
        </label>
        {fe.consent && (
          <p className="mt-1.5 flex items-center gap-1.5 text-sm font-semibold text-danger">
            <IconAlert size={16} /> {fe.consent}
          </p>
        )}
      </div>

      {state.error && (
        <p role="alert" className="flex items-start gap-2 rounded-xl bg-[#fdecec] p-4 text-[15px] font-semibold text-[#a11d22]">
          <IconAlert size={20} className="mt-px shrink-0" /> {state.error}
        </p>
      )}

      <button
        type="submit" disabled={pending}
        className="group flex h-16 w-full items-center justify-center gap-3 rounded-full bg-sky-950 text-[17px] font-medium text-white shadow-[0_16px_32px_-14px_rgb(11_31_69/0.8)] transition-[transform,background-color] duration-200 active:scale-[0.98] hover:bg-sky-900 disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Confirmando…" : "Confirmar presença"}
        {!pending && (
          <span className="flex size-9 items-center justify-center rounded-full bg-white text-sky-950 transition-transform duration-300 group-hover:translate-x-0.5">
            <IconArrowRight size={18} />
          </span>
        )}
      </button>
      <p className="text-center text-[13px] leading-snug text-ink-soft">
        Seu telefone e Instagram ficam só com a organização. Na página aparece apenas nome e empresa.
      </p>
    </form>
  );
}
