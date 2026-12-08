"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import type { GuestRow } from "@/lib/types";
import { stripAccents } from "@/lib/format";
import { AddGuestForm } from "@/components/staff/add-guest-form";
import { IconCheck, IconPlus, IconSearch, IconX } from "@/components/icons";

const SELECT =
  "id, status, kind, invited_by, would_invite, source, checked_in_at, created_at, person:people(id, full_name, name_key, phone_e164, instagram, company, job_title)";

const hhmm = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export function CheckinBoard({ editionId, initial }: { editionId: string; initial: GuestRow[] }) {
  const supabase = useMemo(() => browserClient(), []);
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const { data } = await supabase.from("rsvps").select(SELECT).eq("edition_id", editionId);
    if (data) setRows(data as unknown as GuestRow[]);
  }, [supabase, editionId]);

  // tempo real: outra pessoa da equipe marcou chegada em outro celular
  useEffect(() => {
    const ch = supabase
      .channel(`checkin-${editionId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rsvps", filter: `edition_id=eq.${editionId}` }, (p) => {
        if (p.eventType === "UPDATE") {
          const n = p.new as { id: string; checked_in_at: string | null; status: GuestRow["status"]; kind: GuestRow["kind"] };
          setRows((rs) => rs.map((r) => (r.id === n.id ? { ...r, checked_in_at: n.checked_in_at, status: n.status, kind: n.kind } : r)));
        } else refresh();
      })
      .subscribe((s) => setLive(s === "SUBSCRIBED"));
    const t = setInterval(refresh, 30_000); // rede ruim na portaria: garante sincronia
    return () => {
      supabase.removeChannel(ch);
      clearInterval(t);
    };
  }, [supabase, editionId, refresh]);

  const listed = rows.filter((r) => r.status !== "nao_vai");
  const present = rows.filter((r) => r.checked_in_at).length;
  const expected = rows.filter((r) => r.status === "confirmado").length;

  const results = useMemo(() => {
    const term = stripAccents(q.trim());
    const base = term
      ? rows.filter((r) => {
          const hay = `${r.person.name_key} ${stripAccents(r.person.company ?? "")} ${(r.person.phone_e164 ?? "").slice(-4)}`;
          return term.split(/\s+/).every((t) => hay.includes(t));
        })
      : listed;
    return [...base].sort((a, b) => Number(!!a.checked_in_at) - Number(!!b.checked_in_at) || a.person.full_name.localeCompare(b.person.full_name, "pt-BR"));
  }, [q, rows, listed]);

  async function toggle(r: GuestRow) {
    setBusyId(r.id);
    const { data: u } = await supabase.auth.getUser();
    const next = r.checked_in_at ? null : new Date().toISOString();
    setRows((rs) => rs.map((x) => (x.id === r.id ? { ...x, checked_in_at: next, status: next ? "confirmado" : x.status } : x)));
    const { error } = await supabase
      .from("rsvps")
      .update({ checked_in_at: next, checked_in_by: next ? u.user?.id : null, ...(next ? { status: "confirmado" } : {}) })
      .eq("id", r.id);
    setBusyId(null);
    if (error) {
      alert("Não salvou: " + error.message);
      refresh();
      return;
    }
    if (next) {
      setFlash(r.person.full_name);
      setTimeout(() => setFlash(null), 1600);
      setQ("");
      searchRef.current?.focus();
    }
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24">
      {/* contador ao vivo */}
      <div className="sticky top-14 z-20 -mx-4 bg-paper/95 px-4 pb-3 pt-4 backdrop-blur">
        <div className="flex items-end justify-between rounded-2xl bg-navy-950 px-5 py-4 text-white">
          <div>
            <p className="tabular text-[44px] font-black leading-none">
              {present}
              <span className="text-2xl text-mist"> / {expected}</span>
            </p>
            <p className="mt-1 text-[13px] font-semibold uppercase tracking-wider text-mist">chegaram · confirmados</p>
          </div>
          <span className={`flex items-center gap-1.5 text-[12px] font-bold uppercase tracking-wider ${live ? "text-[#5ee0a8]" : "text-mist"}`}>
            <span className={`size-2 rounded-full ${live ? "bg-[#5ee0a8]" : "bg-mist"}`} /> {live ? "ao vivo" : "conectando"}
          </span>
        </div>
        <div className="relative mt-3">
          <IconSearch size={22} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} autoFocus
            placeholder="Buscar nome, empresa ou final do fone" enterKeyHint="search" autoComplete="off" autoCorrect="off"
            className="h-16 w-full rounded-2xl border-2 border-[#c9d5ef] bg-white pl-13 pr-12 text-[18px] font-semibold focus:border-blue focus:outline-none"
          />
          {q && (
            <button onClick={() => setQ("")} aria-label="Limpar busca" className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-xl text-ink-soft">
              <IconX size={22} />
            </button>
          )}
        </div>
      </div>

      {flash && (
        <div role="status" className="pop fixed inset-x-4 top-24 z-50 mx-auto flex max-w-md items-center justify-center gap-2 rounded-2xl bg-ok p-4 text-center text-lg font-black text-white shadow-2xl">
          <IconCheck size={24} strokeWidth={3} /> {flash} chegou!
        </div>
      )}

      <ul className="space-y-2.5">
        {results.map((r) => {
          const done = !!r.checked_in_at;
          return (
            <li key={r.id} className={`flex items-center gap-3 rounded-2xl border bg-white p-3.5 ${done ? "border-ok/40 bg-[#effaf5]" : "border-[#dbe3f3]"}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[18px] font-extrabold leading-tight">{r.person.full_name}</p>
                <p className="truncate text-[14px] text-ink-soft">
                  {[r.person.company, r.invited_by && `conv. ${r.invited_by}`].filter(Boolean).join(" · ")}
                </p>
                <div className="mt-1 flex flex-wrap gap-1.5">
                  {r.kind === "equipe" && <span className="rounded-md bg-navy-950 px-1.5 py-0.5 text-[11px] font-bold uppercase text-white">Equipe</span>}
                  {r.status === "aguardando" && <span className="rounded-md bg-gold/30 px-1.5 py-0.5 text-[11px] font-bold uppercase">Aguardando</span>}
                  {r.status === "nao_vai" && <span className="rounded-md bg-danger/15 px-1.5 py-0.5 text-[11px] font-bold uppercase text-danger">Disse que não ia</span>}
                </div>
              </div>
              {done ? (
                <button onClick={() => toggle(r)} disabled={busyId === r.id} className="flex h-14 w-24 shrink-0 flex-col items-center justify-center rounded-xl text-ok" aria-label={`Desfazer chegada de ${r.person.full_name}`}>
                  <span className="flex items-center gap-1 text-[16px] font-black"><IconCheck size={18} strokeWidth={3} />{hhmm(r.checked_in_at!)}</span>
                  <span className="text-[11px] font-semibold text-ink-soft underline">desfazer</span>
                </button>
              ) : (
                <button onClick={() => toggle(r)} disabled={busyId === r.id} className="h-14 w-28 shrink-0 rounded-xl bg-ok text-[18px] font-black text-white shadow-[0_8px_18px_-8px_rgb(23_166_115/0.9)] active:scale-95 disabled:opacity-60">
                  Chegou
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {results.length === 0 && (
        <p className="py-6 text-center text-[17px] font-semibold text-ink-soft">Ninguém com “{q}” na lista.</p>
      )}

      <div className="mt-4">
        {adding ? (
          <AddGuestForm editionId={editionId} checkIn defaultName={q} onDone={() => { setAdding(false); setQ(""); refresh(); }} />
        ) : (
          <button onClick={() => setAdding(true)} className="flex h-14 w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#a9b9dc] text-[16px] font-bold text-ink-soft">
            <IconPlus size={20} /> Não tá na lista? Adicionar
          </button>
        )}
      </div>
    </div>
  );
}
