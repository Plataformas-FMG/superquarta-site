"use client";

import { useMemo, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { GUEST_SELECT, type GuestRow, type RsvpKind, type RsvpStatus } from "@/lib/types";
import { fmtDateTime, phoneDisplay, stripAccents } from "@/lib/format";
import { inviterKey } from "@/lib/site";
import { fillTemplate } from "@/lib/fill-template";
import { AddGuestForm } from "@/components/staff/add-guest-form";
import { IconCopy, IconInstagram, IconPlus, IconSearch, IconWhatsApp } from "@/components/icons";

type Filter = "todos" | RsvpStatus | "equipe" | "presentes";
type Sort = "recentes" | "antigos" | "nome" | "empresa" | "convidou" | "chegada";

const SORT_LABEL: Record<Sort, string> = {
  recentes: "Mais recentes", antigos: "Mais antigos", nome: "Nome (A–Z)", empresa: "Empresa (A–Z)", convidou: "Quem convidou", chegada: "Chegada (check-in)",
};
const az = (a: string, b: string) => a.localeCompare(b, "pt-BR", { sensitivity: "base" });

const STATUS_LABEL: Record<RsvpStatus, string> = { confirmado: "Confirmado", aguardando: "Aguardando", nao_vai: "Não vai" };
const STATUS_CLS: Record<RsvpStatus, string> = {
  confirmado: "border-ok/30 bg-[#effaf5] text-[#0f7a55]",
  aguardando: "border-[#f0d9a6] bg-[#fff8e8] text-[#8a5a00]",
  nao_vai: "border-danger/25 bg-[#fdf0f0] text-danger",
};
const SOURCE_LABEL: Record<string, string> = { site: "site", google_form: "Google Forms", import: "planilha", portaria: "portaria", manual: "manual" };

const chipCls = (on: boolean) =>
  `flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[14px] font-medium transition-colors ${
    on ? "border-sky-950 bg-sky-950 text-white" : "border-line bg-white text-ink-soft hover:border-accent/40 hover:text-ink"
  }`;

export function GuestList({ editionId, initial, links = {}, template, canEdit }: { editionId: string; initial: GuestRow[]; links?: Record<string, string>; template: string; canEdit: boolean }) {
  const supabase = useMemo(() => browserClient(), []);
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("todos");
  const [inviter, setInviter] = useState("");
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("recentes");
  const [copied, setCopied] = useState<string | null>(null);

  const personalUrl = (id: string) => (links[id] ? `${window.location.origin}/c/${links[id]}` : null);
  const personalMsg = (r: GuestRow, url: string) => fillTemplate(template, r.person.full_name, url);
  async function copyLink(r: GuestRow) {
    const url = personalUrl(r.id);
    if (!url) return;
    await copyText(r.id + ":msg", personalMsg(r, url));
  }

  // quem convidou, com contagem (nomes normalizados: "clen" e "Clen " viram um só)
  const inviters = useMemo(() => {
    const m = new Map<string, number>();
    rows.forEach((r) => {
      const k = inviterKey(r.invited_by);
      m.set(k, (m.get(k) ?? 0) + 1);
    });
    return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "pt-BR"));
  }, [rows]);

  const base = useMemo(() => (inviter ? rows.filter((r) => inviterKey(r.invited_by) === inviter) : rows), [rows, inviter]);
  const counts = {
    todos: base.length,
    confirmado: base.filter((r) => r.status === "confirmado").length,
    aguardando: base.filter((r) => r.status === "aguardando").length,
    nao_vai: base.filter((r) => r.status === "nao_vai").length,
    equipe: base.filter((r) => r.kind === "equipe").length,
    presentes: base.filter((r) => r.checked_in_at).length,
  };

  const shown = useMemo(() => {
    const term = stripAccents(q.trim());
    const list = base.filter((r) => {
      if (filter === "equipe" && r.kind !== "equipe") return false;
      if (filter === "presentes" && !r.checked_in_at) return false;
      if (["confirmado", "aguardando", "nao_vai"].includes(filter) && r.status !== filter) return false;
      if (!term) return true;
      const hay = `${r.person.name_key} ${stripAccents(r.person.company ?? "")} ${stripAccents(r.invited_by ?? "")} ${r.person.phone_e164 ?? ""}`;
      return term.split(/\s+/).every((t) => hay.includes(t));
    });
    const by: Record<Sort, (a: GuestRow, b: GuestRow) => number> = {
      recentes: (a, b) => b.created_at.localeCompare(a.created_at),
      antigos: (a, b) => a.created_at.localeCompare(b.created_at),
      nome: (a, b) => az(a.person.full_name, b.person.full_name),
      empresa: (a, b) => (!a.person.company ? 1 : 0) - (!b.person.company ? 1 : 0) || az(a.person.company ?? "", b.person.company ?? "") || az(a.person.full_name, b.person.full_name),
      convidou: (a, b) => az(inviterKey(a.invited_by), inviterKey(b.invited_by)) || az(a.person.full_name, b.person.full_name),
      chegada: (a, b) => (b.checked_in_at ?? "").localeCompare(a.checked_in_at ?? "") || az(a.person.full_name, b.person.full_name),
    };
    return [...list].sort(by[sort]);
  }, [base, q, filter, sort]);
  const pending = filter === "todos" ? shown.filter((r) => r.status === "aguardando") : [];
  const main = filter === "todos" ? shown.filter((r) => r.status !== "aguardando") : shown;

  async function update(id: string, patch: Partial<Pick<GuestRow, "status" | "kind" | "invited_by">>) {
    const before = rows;
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const { error } = await supabase.from("rsvps").update(patch).eq("id", id);
    if (error) {
      setRows(before);
      alert("Não salvou: " + error.message);
    }
  }

  async function remove(r: GuestRow) {
    if (!confirm(`Remover ${r.person.full_name} da lista desta edição?

Isso apaga a inscrição dela nesta edição e não dá para desfazer.`)) return;
    const before = rows;
    setRows((rs) => rs.filter((x) => x.id !== r.id));
    setOpen(null);
    const { error } = await supabase.from("rsvps").delete().eq("id", r.id);
    if (error) {
      setRows(before);
      alert("Não removeu: " + error.message);
    }
  }

  async function copyText(id: string, text: string) {
    await navigator.clipboard.writeText(text);
    setCopied(id);
    setTimeout(() => setCopied((c) => (c === id ? null : c)), 2000);
  }

  async function reload() {
    const { data } = await supabase.from("rsvps").select(GUEST_SELECT).eq("edition_id", editionId);
    if (data) setRows((data as unknown as GuestRow[]).sort((a, b) => a.person.full_name.localeCompare(b.person.full_name, "pt-BR")));
  }

  function renderRow(r: GuestRow) {
    const p = r.person;
    const ig = p.instagram?.replace(/^@/, "");
    const wa = p.phone_e164?.replace(/\D/g, "");
    return (
      <li key={r.id} className="px-4 py-3.5 sm:px-5">
        <div className="flex items-start gap-3">
          <button onClick={() => setOpen(open === r.id ? null : r.id)} className="min-w-0 flex-1 text-left">
            <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[16px] font-medium leading-tight">
              {p.full_name}
              {r.kind === "equipe" && <span className="rounded-full bg-sky-950 px-2 py-0.5 text-[11px] font-medium text-white">equipe</span>}
              {r.checked_in_at && <span className="rounded-full bg-ok/12 px-2 py-0.5 text-[11px] font-medium text-[#0f7a55]">presente</span>}
            </p>
            <p className="mt-1 truncate text-[13px] text-ink-soft">
              {[p.company, p.job_title].filter(Boolean).join(" · ") || "sem empresa"}
              {r.invited_by && <> · conv. <span className="font-medium text-ink">{inviterKey(r.invited_by)}</span></>}
            </p>
          </button>
          {canEdit && r.status === "aguardando" && (
            <button onClick={() => update(r.id, { status: "confirmado" })} className="h-9 shrink-0 rounded-full bg-ok px-3.5 text-[13px] font-semibold text-white hover:opacity-90">
              Confirmar
            </button>
          )}
          {canEdit ? (
            <select
              value={r.status} onChange={(e) => update(r.id, { status: e.target.value as RsvpStatus })} aria-label="Status"
              className={`h-9 shrink-0 rounded-full border px-3 text-[13px] font-medium ${STATUS_CLS[r.status]}`}
            >
              {(Object.keys(STATUS_LABEL) as RsvpStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
            </select>
          ) : (
            <span className={`flex h-9 shrink-0 items-center rounded-full border px-3 text-[13px] font-medium ${STATUS_CLS[r.status]}`}>{STATUS_LABEL[r.status]}</span>
          )}
        </div>

        {open === r.id && (
          <div className="mt-3 space-y-3 rounded-[20px] bg-paper p-4 text-[14px]">
            {links[r.id] && (
              <div className="space-y-2 rounded-2xl border border-line bg-white p-3">
                <p className="text-[12px] font-semibold uppercase tracking-wider text-ink-soft">Link pessoal</p>
                <div className="flex items-center gap-2">
                  <input readOnly value={personalUrl(r.id) ?? ""} onFocus={(e) => e.target.select()}
                    className="h-9 min-w-0 flex-1 rounded-full border border-line bg-paper px-3 text-[13px]" />
                  <button onClick={() => copyText(r.id + ":link", personalUrl(r.id)!)} className="flex h-9 shrink-0 items-center gap-1.5 rounded-full bg-sky-950 px-3.5 font-medium text-white hover:bg-sky-900">
                    <IconCopy size={16} /> {copied === r.id + ":link" ? "Copiado!" : "Copiar link"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {wa && r.status === "confirmado" && (
                    <a href={`https://wa.me/${wa}?text=${encodeURIComponent(personalMsg(r, personalUrl(r.id)!))}`} target="_blank" rel="noopener noreferrer"
                      className="flex h-9 items-center gap-1.5 rounded-full bg-[#25d366] px-3.5 font-medium text-[#062b16]">
                      <IconWhatsApp size={17} /> Mandar link no WhatsApp
                    </a>
                  )}
                  {r.status === "confirmado" && (
                    <button onClick={() => copyLink(r)} className="flex h-9 items-center gap-1.5 rounded-full border border-line bg-white px-3.5 font-medium">
                      <IconCopy size={16} /> {copied === r.id + ":msg" ? "Copiado!" : "Copiar mensagem"}
                    </button>
                  )}
                  <a href={`/c/${links[r.id]}`} target="_blank" rel="noopener noreferrer" className="flex h-9 items-center rounded-full px-2 font-medium text-accent hover:underline">
                    Ver página
                  </a>
                </div>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {wa && (
                <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="flex h-10 items-center gap-1.5 rounded-full bg-[#25d366] px-4 font-medium text-[#062b16]">
                  <IconWhatsApp size={18} /> {phoneDisplay(p.phone_e164)}
                </a>
              )}
              {ig && (
                <a href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer" className="flex h-10 items-center gap-1.5 rounded-full border border-line bg-white px-4 font-medium">
                  <IconInstagram size={18} /> @{ig}
                </a>
              )}
            </div>
            {canEdit ? (
              <>
            <div className="flex items-center gap-2">
              <span className="text-ink-soft">Tipo:</span>
              {(["convidado", "equipe"] as RsvpKind[]).map((k) => (
                <button key={k} onClick={() => update(r.id, { kind: k })} aria-pressed={r.kind === k}
                  className={`h-9 rounded-full px-4 font-medium ${r.kind === k ? "bg-sky-950 text-white" : "border border-line bg-white text-ink-soft"}`}>
                  {k === "equipe" ? "Equipe interna" : "Convidado"}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2">
              <span className="shrink-0 text-ink-soft">Quem convidou:</span>
              <input defaultValue={r.invited_by ?? ""} onBlur={(e) => e.target.value !== (r.invited_by ?? "") && update(r.id, { invited_by: e.target.value || null })}
                className="h-9 min-w-0 flex-1 rounded-full border border-line bg-white px-3" />
            </label>
              </>
            ) : (
              <p><span className="text-ink-soft">Quem convidou:</span> {inviterKey(r.invited_by)}{r.kind === "equipe" && " · equipe interna"}</p>
            )}
            {r.authorized_by && <p><span className="text-ink-soft">Entrada autorizada por:</span> {r.authorized_by}</p>}
            {r.would_invite && <p><span className="text-ink-soft">Convidaria:</span> {r.would_invite}</p>}
            <p className="text-[13px] text-ink-soft">
              Registrado em {fmtDateTime(r.created_at)} via {SOURCE_LABEL[r.source] ?? r.source}
              {r.checked_in_at && ` · chegou ${fmtDateTime(r.checked_in_at)}`}
            </p>
            {canEdit && (
              <button onClick={() => remove(r)} className="flex h-9 items-center rounded-full border border-danger/30 bg-white px-4 font-medium text-danger hover:bg-[#fdf0f0]">
                Remover da lista
              </button>
            )}
          </div>
        )}
      </li>
    );
  }

  const chips: [Filter, string][] = [
    ["todos", "Todos"], ["confirmado", "Confirmados"], ["aguardando", "Aguardando"], ["nao_vai", "Não vai"], ["equipe", "Equipe"], ["presentes", "Presentes"],
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-6">
      <div className="grid gap-2.5 sm:grid-cols-[1fr_260px]">
        <div className="relative">
          <IconSearch size={20} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nome, empresa ou fone"
            className="h-13 w-full rounded-full border border-line bg-white pl-13 pr-5 text-[16px] focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
          />
        </div>
        <label className="relative">
          <span className="sr-only">Quem convidou</span>
          <select
            value={inviter} onChange={(e) => setInviter(e.target.value)}
            className={`h-13 w-full appearance-none rounded-full border bg-white pl-5 pr-10 text-[15px] font-medium focus:border-accent focus:outline-none ${inviter ? "border-accent text-ink" : "border-line text-ink-soft"}`}
          >
            <option value="">Quem convidou: todos</option>
            {inviters.map(([name, n]) => <option key={name} value={name}>{name} ({n})</option>)}
          </select>
          <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-ink-soft" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m6 9 6 6 6-6" /></svg>
        </label>
      </div>

      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {chips.map(([k, label]) => (
          <button key={k} onClick={() => setFilter(k)} aria-pressed={filter === k} className={chipCls(filter === k)}>
            {label} <span className="tabular opacity-60">{counts[k]}</span>
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        {adding || !canEdit ? null : (
          <button onClick={() => setAdding(true)} className="group inline-flex h-12 items-center gap-3 rounded-full bg-sky-950 pl-1.5 pr-5 text-[15px] font-medium text-white hover:bg-sky-900">
            <span className="grid size-9 place-items-center rounded-full bg-white text-sky-950"><IconPlus size={18} /></span>
            Adicionar convidado
          </button>
        )}
        <label className="relative ml-auto">
          <span className="sr-only">Ordenar</span>
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)}
            className="h-11 appearance-none rounded-full border border-line bg-white pl-4 pr-10 text-[14px] font-medium text-ink focus:border-accent focus:outline-none">
            {(Object.keys(SORT_LABEL) as Sort[]).map((k) => <option key={k} value={k}>Ordenar: {SORT_LABEL[k]}</option>)}
          </select>
          <svg aria-hidden viewBox="0 0 24 24" className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-ink-soft" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="m6 9 6 6 6-6" /></svg>
        </label>
      </div>
      {adding && (
        <div className="mt-4">
          <AddGuestForm editionId={editionId} checkIn={false} onDone={() => { setAdding(false); reload(); }} />
        </div>
      )}
      {pending.length > 0 && (
        <section className="mt-5">
          <h2 className="mb-2 flex items-center gap-2 px-1 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#8a5a00]">
            Aguardando confirmação <span className="tabular rounded-full bg-[#fff8e8] px-2 py-0.5 tracking-normal">{pending.length}</span>
          </h2>
          <ul className="divide-y divide-[#f0d9a6]/70 overflow-hidden rounded-[28px] border border-[#f0d9a6] bg-[#fffdf6]">
            {pending.map(renderRow)}
          </ul>
        </section>
      )}

      {pending.length > 0 && (
        <h2 className="mb-2 mt-6 px-1 text-[12px] font-semibold uppercase tracking-[0.2em] text-ink-soft">Lista de convidados</h2>
      )}
      <ul className={`${pending.length ? "" : "mt-5 "}divide-y divide-line/70 overflow-hidden rounded-[28px] border border-line bg-white shadow-[0_24px_60px_-44px_rgb(11_31_69/0.55)]`}>
        {main.map(renderRow)}
        {main.length === 0 && <li className="p-8 text-center text-ink-soft">Ninguém nesse filtro.</li>}
      </ul>
    </div>
  );
}
