"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { submitRsvp, type RsvpState } from "@/app/actions/rsvp";
import { IconAlert, IconArrowRight } from "@/components/icons";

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
  "block w-full h-14 rounded-xl border border-[#c9d5ef] bg-white px-4 text-[16px] text-ink placeholder:text-[#7d8bb0] " +
  "transition-[border-color,box-shadow] duration-200 focus:border-blue focus:outline-none focus:ring-4 focus:ring-blue/20 " +
  "aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/15";

function Field({
  label, hint, error, children, htmlFor,
}: { label: string; hint?: string; error?: string; children: React.ReactNode; htmlFor: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={htmlFor} className="block text-[15px] font-bold text-ink">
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
  const invitedRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // anti-robô: marca quando o formulário apareceu
    if (startedRef.current && !startedRef.current.value) startedRef.current.value = String(Date.now());
    // link de convite: superquarta.../?convite=Clen
    const c = new URLSearchParams(window.location.search).get("convite");
    if (c && invitedRef.current && !invitedRef.current.value) invitedRef.current.value = c.slice(0, 60);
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
    <form action={action} className="space-y-5 rounded-3xl bg-paper p-5 text-ink shadow-[0_24px_60px_-20px_rgb(0_0_0/0.6)] sm:p-8" noValidate>
      <input type="hidden" name="edition_id" value={editionId} />
      <input type="hidden" name="edition_slug" value={editionSlug} />
      <input type="hidden" name="edition_number" value={editionNumber} />
      <input type="hidden" name="t" ref={startedRef} defaultValue="" />
      {/* honeypot: humano não vê, robô preenche */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Site <input type="text" name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      <Field label="Quem te convidou?" htmlFor="invited_by" error={fe.invited_by}>
        <input
          id="invited_by" name="invited_by" className={inputCls} placeholder="Nome de quem te chamou"
          autoComplete="off" ref={invitedRef} defaultValue={v.invited_by}
          aria-invalid={!!fe.invited_by} required
        />
      </Field>

      <Field label="Nome completo" htmlFor="full_name" error={fe.full_name}>
        <input
          id="full_name" name="full_name" className={inputCls} placeholder="Como tá no teu documento"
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
            id="instagram" name="instagram" className={`${inputCls} pl-9`} placeholder="teuperfil"
            autoComplete="off" autoCapitalize="none" autoCorrect="off" spellCheck={false} defaultValue={v.instagram}
          />
        </div>
      </Field>

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Empresa" htmlFor="company">
          <input id="company" name="company" className={inputCls} placeholder="Onde tu trabalhas" autoComplete="organization" defaultValue={v.company} />
        </Field>
        <Field label="Cargo" htmlFor="job_title">
          <input id="job_title" name="job_title" className={inputCls} placeholder="Ex.: sócio, diretor" autoComplete="organization-title" defaultValue={v.job_title} />
        </Field>
      </div>

      <Field label="Quem tu convidaria pra Super Quarta?" hint="(opcional)" htmlFor="would_invite">
        <textarea
          id="would_invite" name="would_invite" rows={2} defaultValue={v.would_invite}
          className={`${inputCls} h-auto min-h-[88px] py-3.5 leading-snug`} placeholder="Nome e, se quiser, o contato"
        />
      </Field>

      <div>
        <label
          className={`flex cursor-pointer items-start gap-3.5 rounded-xl border bg-white p-4 transition-colors has-[:checked]:border-blue has-[:checked]:bg-[#eaf4ff] ${fe.consent ? "border-danger" : "border-[#c9d5ef]"}`}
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
        className="group flex h-16 w-full items-center justify-center gap-3 rounded-2xl bg-blue text-lg font-extrabold text-white shadow-[0_12px_28px_-10px_rgb(31_143_255/0.9)] transition-[transform,background-color] duration-200 active:scale-[0.98] hover:bg-blue-strong disabled:cursor-wait disabled:opacity-70"
      >
        {pending ? "Confirmando…" : "Confirmar presença"}
        {!pending && <IconArrowRight size={22} className="transition-transform duration-300 ease-out group-hover:translate-x-1" />}
      </button>
      <p className="text-center text-[13px] leading-snug text-ink-soft">
        Teu telefone e Instagram ficam só com a organização. Na página aparece apenas nome e empresa.
      </p>
    </form>
  );
}
