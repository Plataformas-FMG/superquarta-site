"use client";

import { useEffect, useMemo, useState } from "react";
import { fillTemplate } from "@/lib/fill-template";
import { inviterKey, MANUAL_SENDER } from "@/lib/site";
import { stripAccents } from "@/lib/format";
import { IconCopy, IconSearch, IconWhatsApp } from "@/components/icons";

export type SendRow = { id: string; token: string; name: string; company: string | null; invitedBy: string | null; phone: string | null };

/** Lista para mandar a confirmação à mão: copiar mensagem / abrir WhatsApp / marcar enviado (marcação salva neste aparelho). */
export function ManualSend({ editionNumber, rows, template }: { editionNumber: number; rows: SendRow[]; template: string }) {
  const key = `sq-enviados-${editionNumber}`;
  const [origin, setOrigin] = useState("");
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"todos" | "pendentes" | "enviados">("pendentes");
  const [copied, setCopied] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    // lê dados do navegador depois de montar (não existem no servidor)
    const t = setTimeout(() => {
      setOrigin(window.location.origin);
      try { setSent(new Set(JSON.parse(localStorage.getItem(key) || "[]"))); } catch {}
    }, 0);
    return () => clearTimeout(t);
  }, [key]);

  const link = (r: SendRow) => `${origin}/c/${r.token}`;
  const msg = (r: SendRow) => fillTemplate(template, r.name, link(r));

  function mark(id: string, on: boolean) {
    setSent((s) => {
      const n = new Set(s);
      if (on) n.add(id); else n.delete(id);
      localStorage.setItem(key, JSON.stringify([...n]));
      return n;
    });
  }
  async function copy(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1800);
  }

  const shown = useMemo(() => {
    const term = stripAccents(q.trim());
    return rows.filter((r) => {
      if (only === "pendentes" && sent.has(r.id)) return false;
      if (only === "enviados" && !sent.has(r.id)) return false;
      if (!term) return true;
      return stripAccents(`${r.name} ${r.company ?? ""} ${r.invitedBy ?? ""}`).includes(term);
    });
  }, [rows, q, only, sent]);

  const sentCount = rows.filter((r) => sent.has(r.id)).length;
  const table = () =>
    ["Nome\tEmpresa\tQuem convidou\tLink", ...rows.map((r) => [r.name, r.company ?? "", inviterKey(r.invitedBy), link(r)].join("\t"))].join("\n");

  const chip = (on: boolean) =>
    `flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[14px] font-medium ${on ? "border-sky-950 bg-sky-950 text-white" : "border-line bg-white text-ink-soft hover:text-ink"}`;

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-6">
      <div className="rounded-[24px] border border-[#bfe8d3] bg-[#effaf5] p-4 text-[14px] leading-snug text-[#0b4d35]">
        Envie pelo WhatsApp <strong>{MANUAL_SENDER.display}</strong>. No computador, deixe o WhatsApp Web aberto com esse número antes de clicar em
        &quot;Abrir WhatsApp&quot;. No celular, escolha esse WhatsApp se ele perguntar.
        <span className="mt-1 block text-[13px] opacity-80">A marcação &quot;enviado&quot; fica salva só neste aparelho.</span>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2.5">
        <div className="relative min-w-[220px] flex-1">
          <IconSearch size={19} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nome, empresa ou quem convidou"
            className="h-12 w-full rounded-full border border-line bg-white pl-11 pr-4 text-[15px] focus:border-accent focus:outline-none" />
        </div>
        <button onClick={() => copy("__table", table())} className="flex h-12 items-center gap-2 rounded-full border border-line bg-white px-4 text-[14px] font-medium">
          <IconCopy size={17} /> {copied === "__table" ? "Copiado! Cole na planilha" : "Copiar tabela"}
        </button>
      </div>

      <div className="mt-3 flex gap-2 overflow-x-auto">
        {([["pendentes", "Falta enviar", rows.length - sentCount], ["enviados", "Enviados", sentCount], ["todos", "Todos", rows.length]] as const).map(([k, label, n]) => (
          <button key={k} onClick={() => setOnly(k)} aria-pressed={only === k} className={chip(only === k)}>
            {label} <span className="tabular opacity-60">{n}</span>
          </button>
        ))}
      </div>

      <ul className="mt-4 divide-y divide-line/70 overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_24px_60px_-44px_rgb(11_31_69/0.55)]">
        {shown.map((r) => {
          const done = sent.has(r.id);
          return (
            <li key={r.id} className={`px-4 py-3.5 sm:px-5 ${done ? "bg-[#f4fbf7]" : ""}`}>
              <div className="flex flex-wrap items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[16px] font-medium leading-tight">{r.name}</p>
                  <p className="mt-1 text-[13px] text-ink-soft">
                    {r.company ?? "sem empresa"} · conv. <span className="font-medium text-ink">{inviterKey(r.invitedBy)}</span>
                  </p>
                  <button onClick={() => copy(r.id + ":l", link(r))} className="mt-1 block max-w-full truncate text-left text-[12px] text-accent hover:underline" title="Copiar link">
                    {copied === r.id + ":l" ? "Link copiado!" : link(r)}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button onClick={() => copy(r.id, msg(r))} className="flex h-10 items-center gap-1.5 rounded-full bg-sky-950 px-4 text-[14px] font-medium text-white hover:bg-sky-900">
                    <IconCopy size={16} /> {copied === r.id ? "Copiado!" : "Copiar mensagem"}
                  </button>
                  {r.phone && (
                    <a href={`https://wa.me/${r.phone}?text=${encodeURIComponent(msg(r))}`} target="_blank" rel="noopener noreferrer"
                      onClick={() => mark(r.id, true)}
                      className="flex h-10 items-center gap-1.5 rounded-full bg-[#25d366] px-4 text-[14px] font-medium text-[#062b16]">
                      <IconWhatsApp size={17} /> Abrir WhatsApp
                    </a>
                  )}
                  <button onClick={() => setPreview(preview === r.id ? null : r.id)} className="h-10 rounded-full px-3 text-[14px] font-medium text-ink-soft hover:text-ink">
                    {preview === r.id ? "Fechar" : "Ver texto"}
                  </button>
                  <label className="flex h-10 items-center gap-2 rounded-full border border-line px-3 text-[14px]">
                    <input type="checkbox" checked={done} onChange={(e) => mark(r.id, e.target.checked)} className="size-4 accent-[#17a673]" /> enviado
                  </label>
                </div>
              </div>
              {preview === r.id && (
                <pre className="mt-3 whitespace-pre-wrap rounded-[18px] bg-paper p-4 font-sans text-[14px] leading-relaxed">{msg(r)}</pre>
              )}
            </li>
          );
        })}
        {shown.length === 0 && <li className="p-8 text-center text-ink-soft">{only === "pendentes" ? "Todo mundo já recebeu 🎉" : "Ninguém aqui."}</li>}
      </ul>
    </div>
  );
}
