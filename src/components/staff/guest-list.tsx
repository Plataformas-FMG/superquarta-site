"use client";

import { useMemo, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import type { GuestRow, RsvpKind, RsvpStatus } from "@/lib/types";
import { fmtDateTime, phoneDisplay, stripAccents } from "@/lib/format";
import { AddGuestForm } from "@/components/staff/add-guest-form";
import { ClubLinkTools } from "@/components/staff/club-link-tools";
import { IconInstagram, IconPlus, IconSearch, IconWhatsApp } from "@/components/icons";

type Filter = "todos" | RsvpStatus | "equipe" | "presentes";

const STATUS_LABEL: Record<RsvpStatus, string> = { confirmado: "Confirmado", aguardando: "Aguardando", nao_vai: "Não vai" };
const SOURCE_LABEL: Record<string, string> = { site: "site", google_form: "Google Forms", import: "importado", portaria: "portaria", manual: "manual" };

export function GuestList({ editionId, initial }: { editionId: string; initial: GuestRow[] }) {
  const supabase = useMemo(() => browserClient(), []);
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState<Filter>("todos");
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState<string | null>(null);

  const counts = {
    todos: rows.length,
    confirmado: rows.filter((r) => r.status === "confirmado").length,
    aguardando: rows.filter((r) => r.status === "aguardando").length,
    nao_vai: rows.filter((r) => r.status === "nao_vai").length,
    equipe: rows.filter((r) => r.kind === "equipe").length,
    presentes: rows.filter((r) => r.checked_in_at).length,
  };

  const shown = useMemo(() => {
    const term = stripAccents(q.trim());
    return rows.filter((r) => {
      if (filter === "equipe" && r.kind !== "equipe") return false;
      if (filter === "presentes" && !r.checked_in_at) return false;
      if (["confirmado", "aguardando", "nao_vai"].includes(filter) && r.status !== filter) return false;
      if (!term) return true;
      const hay = `${r.person.name_key} ${stripAccents(r.person.company ?? "")} ${stripAccents(r.invited_by ?? "")} ${r.person.phone_e164 ?? ""}`;
      return term.split(/\s+/).every((t) => hay.includes(t));
    });
  }, [rows, q, filter]);

  async function update(id: string, patch: Partial<Pick<GuestRow, "status" | "kind" | "invited_by">>) {
    const before = rows;
    setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));
    const { error } = await supabase.from("rsvps").update(patch).eq("id", id);
    if (error) {
      setRows(before);
      alert("Não salvou: " + error.message);
    }
  }

  async function reload() {
    const { data } = await supabase
      .from("rsvps")
      .select("id, status, kind, invited_by, would_invite, source, checked_in_at, created_at, person:people(id, full_name, name_key, phone_e164, instagram, company, job_title)")
      .eq("edition_id", editionId);
    if (data) setRows((data as unknown as GuestRow[]).sort((a, b) => a.person.full_name.localeCompare(b.person.full_name, "pt-BR")));
  }

  const chips: [Filter, string][] = [
    ["todos", "Todos"], ["confirmado", "Confirmados"], ["aguardando", "Aguardando"], ["nao_vai", "Não vai"], ["equipe", "Equipe"], ["presentes", "Presentes"],
  ];

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-4">
      <div className="relative">
        <IconSearch size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input
          value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar nome, empresa, quem convidou ou fone"
          className="h-14 w-full rounded-xl border border-[#c9d5ef] bg-white pl-12 pr-4 text-[16px] focus:border-blue focus:outline-none focus:ring-4 focus:ring-blue/20"
        />
      </div>
      <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {chips.map(([k, label]) => (
          <button
            key={k} onClick={() => setFilter(k)} aria-pressed={filter === k}
            className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-[14px] font-bold ${
              filter === k ? "border-navy-950 bg-navy-950 text-white" : "border-[#c9d5ef] bg-white text-ink-soft"
            }`}
          >
            {label} <span className="tabular opacity-70">{counts[k]}</span>
          </button>
        ))}
      </div>

      <div className="mt-4">
        {adding ? (
          <AddGuestForm editionId={editionId} checkIn={false} onDone={() => { setAdding(false); reload(); }} />
        ) : (
          <button onClick={() => setAdding(true)} className="flex h-12 items-center gap-2 rounded-xl bg-blue px-4 text-[15px] font-extrabold text-white">
            <IconPlus size={18} /> Adicionar convidado
          </button>
        )}
      </div>

      <ul className="mt-4 divide-y divide-[#e6ecf7] overflow-hidden rounded-2xl border border-[#dbe3f3] bg-white">
        {shown.map((r) => {
          const p = r.person;
          const ig = p.instagram?.replace(/^@/, "");
          const wa = p.phone_e164?.replace(/\D/g, "");
          return (
            <li key={r.id} className="p-4">
              <div className="flex items-start gap-3">
                <button onClick={() => setOpen(open === r.id ? null : r.id)} className="min-w-0 flex-1 text-left">
                  <p className="flex flex-wrap items-center gap-x-2 text-[17px] font-extrabold leading-tight">
                    {p.full_name}
                    {r.kind === "equipe" && <span className="rounded-md bg-navy-950 px-1.5 py-0.5 text-[11px] font-bold uppercase text-white">Equipe</span>}
                    {r.checked_in_at && <span className="rounded-md bg-ok/15 px-1.5 py-0.5 text-[11px] font-bold uppercase text-ok">Presente</span>}
                  </p>
                  <p className="mt-0.5 truncate text-[14px] text-ink-soft">
                    {[p.company, p.job_title].filter(Boolean).join(" · ") || "sem empresa"}
                    {r.invited_by && <> · conv. <strong className="font-semibold text-ink">{r.invited_by}</strong></>}
                  </p>
                </button>
                <select
                  value={r.status} onChange={(e) => update(r.id, { status: e.target.value as RsvpStatus })} aria-label="Status"
                  className={`h-10 shrink-0 rounded-lg border px-2 text-[14px] font-bold ${
                    r.status === "confirmado" ? "border-ok/40 bg-[#effaf5] text-ok" : r.status === "aguardando" ? "border-gold-deep/40 bg-[#fff7e3] text-[#8a5a00]" : "border-danger/30 bg-[#fdecec] text-danger"
                  }`}
                >
                  {(Object.keys(STATUS_LABEL) as RsvpStatus[]).map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}
                </select>
              </div>

              {open === r.id && (
                <div className="mt-3 space-y-3 rounded-xl bg-paper p-3 text-[14px]">
                  <div className="flex flex-wrap gap-2">
                    {wa && (
                      <a href={`https://wa.me/${wa}`} target="_blank" rel="noopener noreferrer" className="flex h-10 items-center gap-1.5 rounded-lg bg-[#25d366] px-3 font-bold text-[#062b16]">
                        <IconWhatsApp size={18} /> {phoneDisplay(p.phone_e164)}
                      </a>
                    )}
                    {ig && (
                      <a href={`https://instagram.com/${ig}`} target="_blank" rel="noopener noreferrer" className="flex h-10 items-center gap-1.5 rounded-lg border border-[#c9d5ef] bg-white px-3 font-bold">
                        <IconInstagram size={18} /> @{ig}
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink-soft">Tipo:</span>
                    {(["convidado", "equipe"] as RsvpKind[]).map((k) => (
                      <button key={k} onClick={() => update(r.id, { kind: k })} aria-pressed={r.kind === k}
                        className={`h-9 rounded-lg px-3 font-bold capitalize ${r.kind === k ? "bg-navy-950 text-white" : "border border-[#c9d5ef] bg-white text-ink-soft"}`}>
                        {k === "equipe" ? "Equipe interna" : "Convidado"}
                      </button>
                    ))}
                  </div>
                  <label className="flex items-center gap-2">
                    <span className="shrink-0 font-semibold text-ink-soft">Quem convidou:</span>
                    <input defaultValue={r.invited_by ?? ""} onBlur={(e) => e.target.value !== (r.invited_by ?? "") && update(r.id, { invited_by: e.target.value || null })}
                      className="h-9 min-w-0 flex-1 rounded-lg border border-[#c9d5ef] bg-white px-2" />
                  </label>
                  {r.would_invite && <p><span className="font-semibold text-ink-soft">Convidaria:</span> {r.would_invite}</p>}
                  <div>
                    <p className="mb-1.5 font-semibold text-ink-soft">Link do clube:</p>
                    <ClubLinkTools personId={p.id} name={p.full_name} phone={p.phone_e164} />
                  </div>
                  <p className="text-[13px] text-ink-soft">
                    Confirmou em {fmtDateTime(r.created_at)} via {SOURCE_LABEL[r.source] ?? r.source}
                    {r.checked_in_at && ` · chegou ${fmtDateTime(r.checked_in_at)}`}
                  </p>
                </div>
              )}
            </li>
          );
        })}
        {shown.length === 0 && <li className="p-6 text-center text-ink-soft">Ninguém nesse filtro.</li>}
      </ul>
    </div>
  );
}
