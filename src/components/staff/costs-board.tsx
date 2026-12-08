"use client";

import { useMemo, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import type { Cost } from "@/lib/types";
import { fmtBRL } from "@/lib/format";
import { COSTS_SHEET_URL } from "@/lib/site";
import { IconArrowRight, IconPlus, IconX } from "@/components/icons";

type Sponsor = { id: string; name: string; tier_label: string | null; amount: number | null };
type Status = Cost["status"];

const STATUS: Record<Status, { label: string; cls: string }> = {
  a_cotar: { label: "A cotar", cls: "border-line bg-white text-ink-soft" },
  confirmado: { label: "Confirmado", cls: "border-accent/30 bg-[#eef6ff] text-sky-700" },
  pago: { label: "Pago", cls: "border-ok/30 bg-[#effaf5] text-[#0f7a55]" },
  cancelado: { label: "Cancelado", cls: "border-danger/25 bg-[#fdf0f0] text-danger" },
};
const CATEGORIES = ["Alimentação", "Bebidas", "Local", "Som/DJ", "Estrutura", "Produção", "Brindes", "Foto/Vídeo", "Transporte", "Outros"];
const num = (v: FormDataEntryValue | null) => Number(String(v ?? "0").replace(/\./g, "").replace(",", ".")) || 0;
/** Quanto já saiu do caixa: valor pago informado, ou o total quando está marcado como pago. */
const paidOf = (c: Cost) => (c.paid_amount != null ? Number(c.paid_amount) : c.status === "pago" ? Number(c.total) : 0);

const card = "rounded-[28px] border border-line bg-white shadow-[0_24px_60px_-44px_rgb(11_31_69/0.55)]";
const eyebrow = "text-[12px] font-semibold uppercase tracking-[0.28em] text-ink-soft";

export function CostsBoard({ editionId, initialCosts, initialSponsors, canEdit = true }: { editionId: string; initialCosts: Cost[]; initialSponsors: Sponsor[]; canEdit?: boolean }) {
  const supabase = useMemo(() => browserClient(), []);
  const [costs, setCosts] = useState(initialCosts);
  const [sponsors, setSponsors] = useState(initialSponsors);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cat, setCat] = useState("");

  const active = costs.filter((c) => c.status !== "cancelado");
  const previsto = active.reduce((s, c) => s + Number(c.total), 0);
  const pago = active.reduce((s, c) => s + paidOf(c), 0);
  const entrada = sponsors.reduce((s, x) => s + Number(x.amount ?? 0), 0);
  const saldo = entrada - previsto;

  const categories = useMemo(() => {
    const m = new Map<string, number>();
    costs.filter((c) => c.status !== "cancelado").forEach((c) => m.set(c.category || "Outros", (m.get(c.category || "Outros") ?? 0) + Number(c.total)));
    return [...m].sort((a, b) => b[1] - a[1]);
  }, [costs]);
  const shown = cat ? costs.filter((c) => (c.category || "Outros") === cat) : costs;

  async function add(fd: FormData) {
    setBusy(true);
    const row = {
      edition_id: editionId,
      item: String(fd.get("item") ?? "").trim(),
      category: String(fd.get("category") ?? "") || null,
      supplier: String(fd.get("supplier") ?? "").trim() || null,
      qty: num(fd.get("qty")) || 1,
      unit_price: num(fd.get("unit_price")),
      status: (fd.get("status") as Status) || "a_cotar",
    };
    const { data, error } = await supabase.from("costs").insert(row).select("*").single();
    setBusy(false);
    if (error) return alert("Não salvou: " + error.message);
    setCosts((c) => [...c, data as Cost]);
    setAdding(false);
  }

  async function patch(id: string, p: Partial<Pick<Cost, "status" | "paid_amount">>) {
    setCosts((cs) => cs.map((c) => (c.id === id ? { ...c, ...p } : c)));
    const { error } = await supabase.from("costs").update(p).eq("id", id);
    if (error) alert("Não salvou: " + error.message);
  }

  async function remove(c: Cost) {
    if (!confirm(`Apagar "${c.item}"?`)) return;
    const { error } = await supabase.from("costs").delete().eq("id", c.id);
    if (error) return alert("Não apagou: " + error.message);
    setCosts((cs) => cs.filter((x) => x.id !== c.id));
  }

  async function setAmount(id: string, raw: string) {
    const amount = raw.trim() === "" ? null : num(raw);
    setSponsors((ss) => ss.map((s) => (s.id === id ? { ...s, amount } : s)));
    const { error } = await supabase.from("sponsors").update({ amount }).eq("id", id);
    if (error) alert("Não salvou: " + error.message);
  }

  const input = "h-12 w-full rounded-2xl border border-line bg-paper px-4 text-[16px] focus:border-accent focus:bg-white focus:outline-none";

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-6">
      {/* planilha financeira */}
      <a
        href={COSTS_SHEET_URL} target="_blank" rel="noopener noreferrer"
        className={`${card} group flex items-center gap-4 p-4 pr-5 transition-colors hover:border-accent/40`}
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-[#e8f5ec]">
          <svg viewBox="0 0 24 24" className="size-6" aria-hidden><path fill="#0f9d58" d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path fill="#87ceac" d="M14 2v6h6z" /><path fill="#fff" d="M7 11h10v7H7zm1.5 1.5v1.5h3V12.5zm4.5 0v1.5h2.5V12.5zM8.5 15.5V17h3v-1.5zm4.5 0V17h2.5v-1.5z" /></svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-medium">Planilha financeira</span>
          <span className="block truncate text-[13px] text-ink-soft">Edite lá: o site atualiza sozinho a cada 5 minutos (mudanças feitas aqui são sobrescritas)</span>
        </span>
        <span className="grid size-9 shrink-0 place-items-center rounded-full bg-sky-950 text-white transition-transform group-hover:translate-x-0.5"><IconArrowRight size={17} /></span>
      </a>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        {([
          ["Custo previsto", previsto, "text-ink"],
          ["Já pago", pago, "text-[#0f7a55]"],
          ["Patrocínio", entrada, "text-accent"],
          [saldo >= 0 ? "Sobra" : "Falta", Math.abs(saldo), saldo >= 0 ? "text-[#0f7a55]" : "text-danger"],
        ] as const).map(([k, v, cls]) => (
          <div key={k} className={`${card} p-5`}>
            <dt className="text-[13px] font-medium text-ink-soft">{k}</dt>
            <dd className={`tabular mt-1 text-[24px] font-medium tracking-[-0.02em] sm:text-[28px] ${cls}`}>{fmtBRL(v)}</dd>
          </div>
        ))}
      </dl>
      {previsto > 0 && (
        <span className="mt-3 block h-2 overflow-hidden rounded-full bg-white" title="Quanto do previsto já foi pago">
          <span className="block h-full rounded-full bg-ok" style={{ width: `${Math.min(100, (pago / previsto) * 100)}%` }} />
        </span>
      )}

      <h2 className={`${eyebrow} mt-10`}>Patrocínio</h2>
      <ul className={`${card} mt-4 divide-y divide-line/70`}>
        {sponsors.map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-5 py-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium">{s.name}</span>
              <span className="text-[13px] text-ink-soft">{s.tier_label}</span>
            </span>
            <label className="flex items-center gap-1.5">
              <span className="text-ink-soft">R$</span>
              <input disabled={!canEdit} defaultValue={s.amount ?? ""} inputMode="decimal" placeholder="0" onBlur={(e) => setAmount(s.id, e.target.value)}
                className="tabular h-11 w-28 rounded-full border border-line bg-paper px-3 text-right text-[16px] font-medium focus:border-accent focus:outline-none" aria-label={`Valor ${s.name}`} />
            </label>
          </li>
        ))}
      </ul>

      <div className="mt-10 flex items-center justify-between gap-3">
        <h2 className={eyebrow}>Custos ({costs.length})</h2>
        {canEdit && !adding && (
          <button onClick={() => setAdding(true)} className="inline-flex h-11 items-center gap-2 rounded-full bg-sky-950 pl-1.5 pr-4 text-[14px] font-medium text-white hover:bg-sky-900">
            <span className="grid size-8 place-items-center rounded-full bg-white text-sky-950"><IconPlus size={16} /></span> Item
          </button>
        )}
      </div>

      {categories.length > 1 && (
        <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {[["", previsto] as [string, number], ...categories].map(([k, v]) => (
            <button key={k || "todas"} onClick={() => setCat(k)} aria-pressed={cat === k}
              className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full border px-4 text-[13px] font-medium transition-colors ${cat === k ? "border-sky-950 bg-sky-950 text-white" : "border-line bg-white text-ink-soft hover:text-ink"}`}>
              {k || "Todas"} <span className="tabular opacity-60">{fmtBRL(v)}</span>
            </button>
          ))}
        </div>
      )}

      {adding && (
        <form action={add} className={`${card} mt-4 grid grid-cols-2 gap-3 p-5`}>
          <input name="item" required placeholder="Item (ex.: almoço 60 pessoas)" className={`${input} col-span-2`} />
          <select name="category" className={input} defaultValue="">
            <option value="">Categoria</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input name="supplier" placeholder="Fornecedor" className={input} />
          <label className="text-[13px] font-medium text-ink-soft">Qtd<input name="qty" inputMode="decimal" defaultValue="1" className={`${input} mt-1`} /></label>
          <label className="text-[13px] font-medium text-ink-soft">Valor unitário (R$)<input name="unit_price" inputMode="decimal" placeholder="0,00" className={`${input} mt-1`} /></label>
          <select name="status" className={`${input} col-span-2`} defaultValue="a_cotar">
            {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
          </select>
          <button type="button" onClick={() => setAdding(false)} className="h-12 rounded-full border border-line font-medium text-ink-soft">Cancelar</button>
          <button disabled={busy} className="h-12 rounded-full bg-sky-950 font-medium text-white disabled:opacity-60">{busy ? "Salvando…" : "Salvar"}</button>
        </form>
      )}

      <ul className="mt-4 space-y-2.5">
        {shown.map((c) => {
          const paid = paidOf(c);
          const partial = c.status !== "cancelado" && paid > 0 && paid < Number(c.total);
          return (
            <li key={c.id} className="rounded-[22px] border border-line bg-white p-4 pl-5">
              <div className="flex items-start gap-3">
                <div className="min-w-0 flex-1">
                  <p className={`font-medium leading-tight ${c.status === "cancelado" ? "text-ink-soft line-through" : ""}`}>{c.item}</p>
                  <p className="mt-1 text-[13px] text-ink-soft">
                    {[c.category, c.supplier, Number(c.qty) !== 1 && `${Number(c.qty)} × ${fmtBRL(c.unit_price)}`].filter(Boolean).join(" · ")}
                  </p>
                  {c.notes && <p className="mt-1 text-[13px] text-ink-soft">{c.notes}</p>}
                </div>
                <div className="shrink-0 text-right">
                  <p className="tabular text-[17px] font-medium">{fmtBRL(c.total)}</p>
                  {partial && <p className="tabular text-[12px] text-[#0f7a55]">pago {fmtBRL(paid)}</p>}
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <select disabled={!canEdit} value={c.status} onChange={(e) => patch(c.id, { status: e.target.value as Status })} aria-label="Status"
                  className={`h-10 flex-1 rounded-full border px-3 text-[14px] font-medium ${STATUS[c.status].cls}`}>
                  {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
                </select>
                <label className="flex items-center gap-1 text-[13px] text-ink-soft">
                  pago R$
                  <input disabled={!canEdit} defaultValue={c.paid_amount ?? ""} inputMode="decimal" placeholder="—"
                    onBlur={(e) => { const v = e.target.value.trim() === "" ? null : num(e.target.value); if (v !== (c.paid_amount ?? null)) patch(c.id, { paid_amount: v }); }}
                    className="tabular h-10 w-24 rounded-full border border-line bg-paper px-3 text-right text-[14px] text-ink focus:border-accent focus:outline-none" aria-label={`Valor pago ${c.item}`} />
                </label>
                {canEdit && <button onClick={() => remove(c)} aria-label={`Apagar ${c.item}`} className="grid size-10 place-items-center rounded-full text-ink-soft hover:bg-[#fdf0f0] hover:text-danger">
                  <IconX size={18} />
                </button>}
              </div>
            </li>
          );
        })}
        {costs.length === 0 && !adding && <li className="rounded-[22px] border border-dashed border-line p-6 text-center text-ink-soft">Nenhum custo lançado ainda.</li>}
      </ul>
    </main>
  );
}
