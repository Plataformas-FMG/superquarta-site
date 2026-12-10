"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { fillTemplate } from "@/lib/fill-template";
import { inviterKey, MANUAL_SENDER } from "@/lib/site";
import { stripAccents } from "@/lib/format";
import type { ManualKit } from "@/lib/manual-message";
import { IconCopy, IconSearch, IconWhatsApp } from "@/components/icons";

export type SendRow = {
  id: string; token: string; name: string; company: string | null; invitedBy: string | null; phone: string | null;
  confirmed: boolean; present: boolean;
};

type Kind = "pre" | "confirmacao" | "pos" | "pos_agradece" | "livre";
type Audience = "confirmados" | "foram" | "faltaram";

const KINDS: { k: Kind; label: string; hint: string }[] = [
  { k: "pre", label: "Pré-evento", hint: "Lembrete com data, local e link pessoal" },
  { k: "confirmacao", label: "Confirmação", hint: "Confirma a presença com como chegar, programação e link" },
  { k: "pos", label: "Pós-evento", hint: "Agradece a presença (sem link)" },
  { k: "pos_agradece", label: "Pós + agradecimentos", hint: "Agradece a presença e o Grupo Emanoel, com Pix para contribuir" },
  { k: "livre", label: "Escrever a minha", hint: "Você escreve o texto e insere o que quiser" },
];
const AUDIENCES: { k: Audience; label: string }[] = [
  { k: "confirmados", label: "Confirmados" },
  { k: "foram", label: "Foram (check-in)" },
  { k: "faltaram", label: "Confirmados que não foram" },
];
const INSERTS: [string, string][] = [
  ["nome", "Nome"], ["link", "Link pessoal"], ["data", "Data e hora"], ["local", "Local"],
  ["como_chegar", "Como chegar"], ["programacao", "Programação"], ["site", "Site"], ["pix", "Chave Pix"],
];
const CUSTOM_KEY = "sq-texto-livre";

/** Envio manual: escolhe a mensagem e o público, depois copia ou abre o WhatsApp de um por um. */
export function ManualSend({ editionNumber, rows, kit }: { editionNumber: number; rows: SendRow[]; kit: ManualKit }) {
  const [kind, setKind] = useState<Kind>("confirmacao");
  const [audience, setAudience] = useState<Audience>("confirmados");
  const [custom, setCustom] = useState("");
  const [origin, setOrigin] = useState("");
  const [sent, setSent] = useState<Set<string>>(new Set());
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<"todos" | "pendentes" | "enviados">("pendentes");
  const [copied, setCopied] = useState<string | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const area = useRef<HTMLTextAreaElement>(null);

  // a confirmação mantém a chave antiga, para não perder o que já foi marcado
  const sentKey = kind === "confirmacao" ? `sq-enviados-${editionNumber}` : `sq-enviados-${editionNumber}-${kind}`;

  useEffect(() => {
    // dados do navegador só existem depois de montar
    const t = setTimeout(() => {
      setOrigin(window.location.origin);
      setCustom((c) => c || localStorage.getItem(CUSTOM_KEY) || "");
      try { setSent(new Set(JSON.parse(localStorage.getItem(sentKey) || "[]"))); } catch { setSent(new Set()); }
    }, 0);
    return () => clearTimeout(t);
  }, [sentKey]);

  const template = kind === "livre" ? custom : kit.presets[kind];
  const link = (r: SendRow) => `${origin}/c/${r.token}`;
  const msg = (r: SendRow) => fillTemplate(template, r.name, link(r), kit.blocks);

  function chooseKind(k: Kind) {
    setKind(k);
    setPreview(null);
    if (k === "pos" || k === "pos_agradece") setAudience(rows.some((r) => r.present) ? "foram" : "confirmados");
    else if (k !== "livre") setAudience("confirmados");
  }
  function saveCustom(text: string) {
    setCustom(text);
    localStorage.setItem(CUSTOM_KEY, text);
  }
  function insert(key: string) {
    const el = area.current;
    const token = `{${key}}`;
    const block = ["como_chegar", "programacao", "pix", "data", "local"].includes(key);
    if (!el) return saveCustom(custom + token);
    const start = el.selectionStart ?? custom.length;
    const end = el.selectionEnd ?? custom.length;
    const before = custom.slice(0, start);
    const pad = block && before && !before.endsWith("\n") ? "\n" : "";
    const next = before + pad + token + (block ? "\n" : "") + custom.slice(end);
    saveCustom(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = (before + pad + token + (block ? "\n" : "")).length;
      el.setSelectionRange(pos, pos);
    });
  }
  function mark(id: string, on: boolean) {
    setSent((s) => {
      const n = new Set(s);
      if (on) n.add(id); else n.delete(id);
      localStorage.setItem(sentKey, JSON.stringify([...n]));
      return n;
    });
  }
  async function copy(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 1800);
  }

  const audienceRows = useMemo(() => rows.filter((r) =>
    audience === "foram" ? r.present : audience === "faltaram" ? r.confirmed && !r.present : r.confirmed,
  ), [rows, audience]);

  const shown = useMemo(() => {
    const term = stripAccents(q.trim());
    return audienceRows.filter((r) => {
      if (only === "pendentes" && sent.has(r.id)) return false;
      if (only === "enviados" && !sent.has(r.id)) return false;
      if (!term) return true;
      return stripAccents(`${r.name} ${r.company ?? ""} ${r.invitedBy ?? ""}`).includes(term);
    });
  }, [audienceRows, q, only, sent]);

  const sentCount = audienceRows.filter((r) => sent.has(r.id)).length;
  const audienceCount = (a: Audience) => rows.filter((r) => (a === "foram" ? r.present : a === "faltaram" ? r.confirmed && !r.present : r.confirmed)).length;
  const table = () =>
    ["Nome\tEmpresa\tQuem convidou\tLink", ...audienceRows.map((r) => [r.name, r.company ?? "", inviterKey(r.invitedBy), link(r)].join("\t"))].join("\n");
  const empty = !template.trim();

  const chip = (on: boolean) =>
    `flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[14px] font-medium ${on ? "border-sky-950 bg-sky-950 text-white" : "border-line bg-white text-ink-soft hover:text-ink"}`;
  const card = "rounded-[24px] border border-line bg-white p-4 shadow-[0_24px_60px_-44px_rgb(11_31_69/0.55)] sm:p-5";
  const eyebrow = "text-[12px] font-semibold uppercase tracking-[0.2em] text-ink-soft";

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-6">
      <div className="rounded-[24px] border border-[#bfe8d3] bg-[#effaf5] p-4 text-[14px] leading-snug text-[#0b4d35]">
        Envie pelo WhatsApp <strong>{MANUAL_SENDER.display}</strong>. No computador, deixe o WhatsApp Web aberto com esse número antes de clicar em
        &quot;Abrir WhatsApp&quot;. No celular, escolha esse WhatsApp se ele perguntar.
        <span className="mt-1 block text-[13px] opacity-80">A marcação &quot;enviado&quot; fica salva só neste aparelho, separada para cada mensagem.</span>
      </div>

      {/* 1. qual mensagem */}
      <section className="mt-5">
        <p className={eyebrow}>1. Qual mensagem</p>
        <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
          {KINDS.map(({ k, label, hint }) => (
            <button key={k} onClick={() => chooseKind(k)} aria-pressed={kind === k}
              className={`rounded-[20px] border p-3 text-left transition-colors ${kind === k ? "border-sky-950 bg-sky-950 text-white" : "border-line bg-white hover:border-accent/50"}`}>
              <span className="block text-[15px] font-semibold">{label}</span>
              <span className={`mt-0.5 block text-[12px] leading-snug ${kind === k ? "text-white/75" : "text-ink-soft"}`}>{hint}</span>
            </button>
          ))}
        </div>
      </section>

      {/* texto */}
      {kind === "livre" ? (
        <section className={`${card} mt-4`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className={eyebrow}>Seu texto</p>
            <span className="flex flex-wrap gap-1.5 text-[13px]">
              <span className="text-ink-soft">Começar de:</span>
              {(["pre", "confirmacao", "pos", "pos_agradece"] as const).map((k) => (
                <button key={k} onClick={() => { if (!custom.trim() || confirm("Trocar o texto atual pelo modelo?")) saveCustom(kit.presets[k]); }}
                  className="font-medium text-accent hover:underline">
                  {KINDS.find((x) => x.k === k)!.label}
                </button>
              ))}
            </span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {INSERTS.filter(([k]) => k !== "pix" || kit.hasPix).map(([k, label]) => (
              <button key={k} onClick={() => insert(k)}
                className={`h-9 rounded-full border px-3 text-[13px] font-medium ${k === "pix" ? "border-[#f0d9a6] bg-[#fff8e8] text-[#8a5a00]" : "border-line bg-paper hover:border-accent/50"}`}>
                + {label}
              </button>
            ))}
          </div>
          <textarea ref={area} value={custom} onChange={(e) => saveCustom(e.target.value)} rows={9}
            placeholder={"Escreva aqui. Ex.: Olá, {nome}! ...\nUse os botões acima para inserir nome, link, como chegar, chave Pix..."}
            className="mt-3 w-full rounded-[18px] border border-line bg-white p-4 text-[15px] leading-relaxed focus:border-accent focus:outline-none" />
          <p className="mt-1 text-[12px] text-ink-soft">
            O que está entre chaves (ex.: {"{nome}"}) é trocado para cada pessoa. O texto fica salvo neste aparelho.
          </p>
          {audienceRows[0] && custom.trim() && (
            <>
              <p className={`${eyebrow} mt-4`}>Como fica para {audienceRows[0].name.split(" ")[0]}</p>
              <pre className="mt-2 whitespace-pre-wrap rounded-[18px] bg-paper p-4 font-sans text-[14px] leading-relaxed">{msg(audienceRows[0])}</pre>
            </>
          )}
        </section>
      ) : (
        <details className={`${card} mt-4`}>
          <summary className="cursor-pointer text-[14px] font-medium">Ver o texto da mensagem</summary>
          <pre className="mt-3 whitespace-pre-wrap font-sans text-[14px] leading-relaxed text-ink">{template}</pre>
          <p className="mt-2 text-[12px] text-ink-soft">
            Quer mudar algo ou incluir a chave Pix? Use &quot;Escrever a minha&quot; e comece a partir deste modelo.
          </p>
        </details>
      )}

      {/* 2. para quem */}
      <section className="mt-6">
        <p className={eyebrow}>2. Para quem</p>
        <div className="mt-2 flex gap-2 overflow-x-auto pb-1">
          {AUDIENCES.map(({ k, label }) => (
            <button key={k} onClick={() => setAudience(k)} aria-pressed={audience === k} className={chip(audience === k)}>
              {label} <span className="tabular opacity-60">{audienceCount(k)}</span>
            </button>
          ))}
        </div>
      </section>

      {/* 3. enviar */}
      <section className="mt-6">
        <p className={eyebrow}>3. Enviar um por um</p>
        <div className="mt-2 flex flex-wrap items-center gap-2.5">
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
          {([["pendentes", "Falta enviar", audienceRows.length - sentCount], ["enviados", "Enviados", sentCount], ["todos", "Todos", audienceRows.length]] as const).map(([k, label, n]) => (
            <button key={k} onClick={() => setOnly(k)} aria-pressed={only === k} className={chip(only === k)}>
              {label} <span className="tabular opacity-60">{n}</span>
            </button>
          ))}
        </div>

        {empty && <p className="mt-4 rounded-2xl border border-[#f0d9a6] bg-[#fff8e8] p-4 text-[14px] text-[#8a5a00]">Escreva o texto acima para liberar o envio.</p>}

        <ul className="mt-4 divide-y divide-line/70 overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_24px_60px_-44px_rgb(11_31_69/0.55)]">
          {shown.map((r) => {
            const done = sent.has(r.id);
            const text = msg(r);
            return (
              <li key={r.id} className={`px-4 py-3.5 sm:px-5 ${done ? "bg-[#f4fbf7]" : ""}`}>
                <div className="flex flex-wrap items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-[16px] font-medium leading-tight">
                      {r.name}
                      {r.present && <span className="rounded-full bg-ok/12 px-2 py-0.5 text-[11px] font-medium text-[#0f7a55]">foi</span>}
                    </p>
                    <p className="mt-1 text-[13px] text-ink-soft">
                      {r.company ?? "sem empresa"} · conv. <span className="font-medium text-ink">{inviterKey(r.invitedBy)}</span>
                    </p>
                    <button onClick={() => copy(r.id + ":l", link(r))} className="mt-1 block max-w-full truncate text-left text-[12px] text-accent hover:underline" title="Copiar link pessoal">
                      {copied === r.id + ":l" ? "Link copiado!" : link(r)}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button disabled={empty} onClick={() => copy(r.id, text)} className="flex h-10 items-center gap-1.5 rounded-full bg-sky-950 px-4 text-[14px] font-medium text-white hover:bg-sky-900 disabled:opacity-40">
                      <IconCopy size={16} /> {copied === r.id ? "Copiado!" : "Copiar mensagem"}
                    </button>
                    {r.phone && !empty && (
                      <a href={`https://wa.me/${r.phone}?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer"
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
                  <pre className="mt-3 whitespace-pre-wrap rounded-[18px] bg-paper p-4 font-sans text-[14px] leading-relaxed">{text}</pre>
                )}
              </li>
            );
          })}
          {shown.length === 0 && <li className="p-8 text-center text-ink-soft">{only === "pendentes" && audienceRows.length ? "Todo mundo já recebeu esta mensagem 🎉" : "Ninguém aqui."}</li>}
        </ul>
      </section>
    </div>
  );
}
