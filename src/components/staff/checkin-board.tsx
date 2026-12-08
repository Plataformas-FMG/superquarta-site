"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import { GUEST_SELECT, type GuestRow } from "@/lib/types";
import { stripAccents } from "@/lib/format";
import { inviterKey } from "@/lib/site";
import { AddGuestForm } from "@/components/staff/add-guest-form";
import { IconCheck, IconPlus, IconSearch, IconX } from "@/components/icons";

const hhmm = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

const tag = "rounded-full px-2 py-0.5 text-[11px] font-medium";

export function CheckinBoard({ editionId, initial, canEdit = true }: { editionId: string; initial: GuestRow[]; canEdit?: boolean }) {
  const supabase = useMemo(() => browserClient(), []);
  const [rows, setRows] = useState(initial);
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [live, setLive] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const [resetOpen, setResetOpen] = useState(false);
  const [resetWord, setResetWord] = useState("");
  const [resetting, setResetting] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(async () => {
    const { data } = await supabase.from("rsvps").select(GUEST_SELECT).eq("edition_id", editionId);
    if (data) setRows(data as unknown as GuestRow[]);
  }, [supabase, editionId]);

  // tempo real: outra pessoa da equipe marcou chegada em outro celular
  useEffect(() => {
    const ch = supabase
      .channel(`checkin-${editionId}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "rsvps", filter: `edition_id=eq.${editionId}` }, (p) => {
        if (p.eventType === "UPDATE") {
          const n = p.new as { id: string; checked_in_at: string | null; status: GuestRow["status"]; kind: GuestRow["kind"]; authorized_by: string | null };
          setRows((rs) => rs.map((r) => (r.id === n.id ? { ...r, checked_in_at: n.checked_in_at, status: n.status, kind: n.kind, authorized_by: n.authorized_by } : r)));
        } else refresh();
      })
      .subscribe((s) => setLive(s === "SUBSCRIBED"));
    const t = setInterval(refresh, 30_000); // rede ruim na portaria: garante sincronia
    return () => {
      supabase.removeChannel(ch);
      clearInterval(t);
    };
  }, [supabase, editionId, refresh]);

  const present = rows.filter((r) => r.checked_in_at).length;
  const expected = rows.filter((r) => r.status === "confirmado").length;
  const pct = expected ? Math.min(100, Math.round((present / expected) * 100)) : 0;

  const results = useMemo(() => {
    const term = stripAccents(q.trim());
    const base = term
      ? rows.filter((r) => {
          const hay = `${r.person.name_key} ${stripAccents(r.person.company ?? "")} ${(r.person.phone_e164 ?? "").slice(-4)}`;
          return term.split(/\s+/).every((t) => hay.includes(t));
        })
      : rows.filter((r) => r.status !== "nao_vai");
    return [...base].sort((a, b) => Number(!!a.checked_in_at) - Number(!!b.checked_in_at) || a.person.full_name.localeCompare(b.person.full_name, "pt-BR"));
  }, [q, rows]);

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

  async function resetAll() {
    if (resetWord.trim().toLowerCase() !== "zerar") return;
    setResetting(true);
    const { error } = await supabase
      .from("rsvps")
      .update({ checked_in_at: null, checked_in_by: null })
      .eq("edition_id", editionId)
      .not("checked_in_at", "is", null);
    setResetting(false);
    if (error) return alert("Não zerou: " + error.message);
    setRows((rs) => rs.map((r) => ({ ...r, checked_in_at: null })));
    setResetOpen(false);
    setResetWord("");
  }

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24">
      {/* contador ao vivo + busca, presos no topo */}
      <div className="sticky top-16 z-20 -mx-4 bg-[#f3f7fc]/90 px-4 pb-3 pt-4 backdrop-blur-xl">
        <div className="rounded-[28px] border border-line bg-white px-5 py-4 shadow-[0_24px_60px_-44px_rgb(11_31_69/0.55)]">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="tabular text-[44px] font-medium leading-none tracking-[-0.03em] text-sky-950">
                {present}
                <span className="text-[22px] text-ink-soft"> / {expected}</span>
              </p>
              <p className="mt-1.5 text-[13px] text-ink-soft">chegaram · confirmados</p>
            </div>
            <span className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-medium ${live ? "bg-ok/10 text-[#0f7a55]" : "bg-paper text-ink-soft"}`}>
              <span className={`size-2 rounded-full ${live ? "animate-pulse bg-ok" : "bg-ink-soft/50"}`} /> {live ? "ao vivo" : "conectando"}
            </span>
          </div>
          <span className="mt-3 block h-1.5 overflow-hidden rounded-full bg-paper">
            <span className="block h-full rounded-full bg-ok transition-[width] duration-500" style={{ width: `${pct}%` }} />
          </span>
        </div>
        <div className="relative mt-3">
          <IconSearch size={22} className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-ink-soft" />
          <input
            ref={searchRef} value={q} onChange={(e) => setQ(e.target.value)} autoFocus
            placeholder="Nome, empresa ou final do fone" enterKeyHint="search" autoComplete="off" autoCorrect="off"
            className="h-15 w-full rounded-full border border-line bg-white pl-14 pr-14 text-[17px] font-medium shadow-[0_10px_30px_-22px_rgb(11_31_69/0.6)] focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15"
          />
          {q && (
            <button onClick={() => setQ("")} aria-label="Limpar busca" className="absolute right-2 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-ink-soft hover:bg-paper">
              <IconX size={20} />
            </button>
          )}
        </div>
      </div>

      {flash && (
        <div role="status" className="pop fixed inset-x-4 top-24 z-50 mx-auto flex max-w-md items-center justify-center gap-2 rounded-full bg-ok px-5 py-4 text-center text-lg font-medium text-white shadow-2xl">
          <IconCheck size={22} strokeWidth={3} /> {flash} chegou!
        </div>
      )}

      <ul className="mt-1 space-y-2.5">
        {results.map((r) => {
          const done = !!r.checked_in_at;
          return (
            <li key={r.id} className={`flex items-center gap-3 rounded-[22px] border p-3.5 pl-4 transition-colors ${done ? "border-ok/30 bg-[#f1fbf6]" : "border-line bg-white"}`}>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[17px] font-medium leading-tight">{r.person.full_name}</p>
                <p className="mt-0.5 truncate text-[13px] text-ink-soft">
                  {[r.person.company, r.invited_by && `conv. ${inviterKey(r.invited_by)}`, r.authorized_by && `autorizou ${r.authorized_by}`].filter(Boolean).join(" · ")}
                </p>
                {(r.kind === "equipe" || r.status !== "confirmado") && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {r.kind === "equipe" && <span className={`${tag} bg-sky-950 text-white`}>equipe</span>}
                    {r.status === "aguardando" && <span className={`${tag} bg-[#fff1cc] text-[#8a5a00]`}>aguardando</span>}
                    {r.status === "nao_vai" && <span className={`${tag} bg-danger/10 text-danger`}>disse que não ia</span>}
                  </div>
                )}
              </div>
              {!canEdit ? (
                <span className={`shrink-0 text-[14px] font-semibold ${done ? "text-[#0f7a55]" : "text-ink-soft"}`}>{done ? `chegou ${hhmm(r.checked_in_at!)}` : "não chegou"}</span>
              ) : done ? (
                <button onClick={() => toggle(r)} disabled={busyId === r.id} className="flex h-13 w-24 shrink-0 flex-col items-center justify-center rounded-full text-[#0f7a55]" aria-label={`Desfazer chegada de ${r.person.full_name}`}>
                  <span className="flex items-center gap-1 text-[15px] font-semibold"><IconCheck size={17} strokeWidth={3} />{hhmm(r.checked_in_at!)}</span>
                  <span className="text-[11px] text-ink-soft underline">desfazer</span>
                </button>
              ) : (
                <button onClick={() => toggle(r)} disabled={busyId === r.id} className="h-13 w-28 shrink-0 rounded-full bg-ok text-[16px] font-semibold text-white shadow-[0_10px_22px_-10px_rgb(23_166_115/0.9)] transition-transform active:scale-95 disabled:opacity-60">
                  Chegou
                </button>
              )}
            </li>
          );
        })}
      </ul>

      {results.length === 0 && (
        <p className="py-6 text-center text-[16px] text-ink-soft">Ninguém com “{q}” na lista.</p>
      )}

      {canEdit && (<>
      <div className="mt-4">
        {adding ? (
          <AddGuestForm editionId={editionId} checkIn defaultName={q} onDone={() => { setAdding(false); setQ(""); refresh(); }} />
        ) : (
          <button onClick={() => setAdding(true)} className="flex h-14 w-full items-center justify-center gap-2 rounded-full border-2 border-dashed border-[#b9c9e3] text-[15px] font-medium text-ink-soft transition-colors hover:border-accent hover:text-ink">
            <IconPlus size={20} /> Não tá na lista? Liberar entrada
          </button>
        )}
      </div>

      {/* zerar: só com a palavra digitada */}
      <div className="mt-12 border-t border-line pt-6">
        {resetOpen ? (
          <div className="rounded-[24px] border border-danger/25 bg-[#fff6f6] p-5">
            <p className="text-[15px] font-medium text-ink">Zerar todos os check-ins desta edição?</p>
            <p className="mt-1 text-[14px] text-ink-soft">
              Desmarca a chegada de <strong className="text-ink">{present}</strong> {present === 1 ? "pessoa" : "pessoas"}. Os cadastros continuam. Para confirmar, digite <strong className="text-danger">zerar</strong>.
            </p>
            <input
              value={resetWord} onChange={(e) => setResetWord(e.target.value)} placeholder="zerar" autoComplete="off" autoCapitalize="none"
              className="mt-3 h-12 w-full rounded-full border border-danger/30 bg-white px-5 text-[16px] focus:border-danger focus:outline-none"
            />
            <div className="mt-3 grid grid-cols-2 gap-2.5">
              <button onClick={() => { setResetOpen(false); setResetWord(""); }} className="h-12 rounded-full border border-line bg-white font-medium text-ink-soft">Cancelar</button>
              <button onClick={resetAll} disabled={resetWord.trim().toLowerCase() !== "zerar" || resetting} className="h-12 rounded-full bg-danger font-medium text-white disabled:opacity-40">
                {resetting ? "Zerando…" : "Zerar check-ins"}
              </button>
            </div>
          </div>
        ) : (
          <button onClick={() => setResetOpen(true)} disabled={present === 0} className="mx-auto flex h-11 items-center rounded-full px-5 text-[14px] font-medium text-danger hover:bg-danger/5 disabled:text-ink-soft disabled:opacity-50">
            Zerar check-ins
          </button>
        )}
      </div>
      </>)}
    </div>
  );
}
