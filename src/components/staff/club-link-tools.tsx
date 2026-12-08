"use client";

import { useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { firstName, siteUrl } from "@/lib/format";
import { IconCheck, IconCopy, IconWhatsApp } from "@/components/icons";

/** Link pessoal do clube de um convidado: copiar, mandar no WhatsApp dele, gerar novo. */
export function ClubLinkTools({ personId, name, phone }: { personId: string; name: string; phone: string | null }) {
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const link = token ? `${siteUrl()}/c/${token}` : null;
  const wa = phone?.replace(/\D/g, "");
  const msg = link
    ? `Oi, ${firstName(name)}! Teu link pessoal do clube da Super Quarta (vê quem vai, põe foto e troca contato): ${link}\nÉ só teu, não passa adiante 😉`
    : "";

  async function load() {
    setBusy(true);
    const { data, error } = await browserClient().from("people").select("access_token").eq("id", personId).maybeSingle();
    setBusy(false);
    if (error || !data) return alert("Não carregou o link: " + (error?.message ?? "pessoa não encontrada"));
    setToken(data.access_token as string);
  }

  async function regenerate() {
    if (!confirm(`Gerar um link novo pra ${name}? O link antigo para de funcionar.`)) return;
    setBusy(true);
    const { data, error } = await browserClient().rpc("regenerate_access_token", { p_person_id: personId });
    setBusy(false);
    if (error || !data) return alert("Não gerou: " + (error?.message ?? "sem resposta"));
    setToken(data as string);
  }

  async function copy() {
    if (!link) return;
    await navigator.clipboard.writeText(link);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  }

  if (!link) {
    return (
      <button onClick={load} disabled={busy} className="h-10 rounded-lg border border-[#c9d5ef] bg-white px-3 font-bold text-ink disabled:opacity-60">
        {busy ? "Carregando…" : "Ver link do clube"}
      </button>
    );
  }

  return (
    <div className="space-y-2">
      <p className="break-all rounded-lg border border-[#dbe3f3] bg-white px-2 py-1.5 font-mono text-[12px]">{link}</p>
      <div className="flex flex-wrap gap-2">
        <button onClick={copy} className="flex h-10 items-center gap-1.5 rounded-lg bg-navy-950 px-3 font-bold text-white">
          {copied ? <><IconCheck size={16} /> Copiado</> : <><IconCopy size={16} /> Copiar link</>}
        </button>
        {wa && (
          <a href={`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer"
            className="flex h-10 items-center gap-1.5 rounded-lg bg-[#25d366] px-3 font-bold text-[#062b16]">
            <IconWhatsApp size={16} /> Mandar pra pessoa
          </a>
        )}
        <button onClick={regenerate} disabled={busy} className="h-10 rounded-lg border border-danger/30 bg-white px-3 font-bold text-danger disabled:opacity-60">
          {busy ? "Gerando…" : "Gerar novo link"}
        </button>
      </div>
    </div>
  );
}
