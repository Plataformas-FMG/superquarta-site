"use client";

import { useMemo, useState } from "react";
import { browserClient } from "@/lib/supabase/browser";
import type { Cost } from "@/lib/types";
import { fmtBRL } from "@/lib/format";
import { IconPlus, IconX } from "@/components/icons";

type Sponsor = { id: string; name: string; tier_label: string | null; amount: number | null };
type Status = Cost["status"];

const STATUS: Record<Status, { label: string; cls: string }> = {
  a_cotar: { label: "A cotar", cls: "border-[#c9d5ef] bg-white text-ink-soft" },
  confirmado: { label: "Confirmado", cls: "border-blue/40 bg-[#eaf4ff] text-blue-strong" },
  pago: { label: "Pago", cls: "border-ok/40 bg-[#effaf5] text-ok" },
  cancelado: { label: "Cancelado", cls: "border-danger/30 bg-[#fdecec] text-danger line-through" },
};
const CATEGORIES = ["Alimentação", "Bebidas", "Local", "Som/DJ", "Estrutura", "Produção", "Brindes", "Foto/Vídeo", "Transporte", "Outros"];
const num = (v: FormDataEntryValue | null) => Number(String(v ?? "0").replace(/\./g, "").replace(",", ".")) || 0;

export function CostsBoard({ editionId, initialCosts, initialSponsors }: { editionId: string; initialCosts: Cost[]; initialSponsors: Sponsor[] }) {
  const supabase = useMemo(() => browserClient(), []);
  const [costs, setCosts] = useState(initialCosts);
  const [sponsors, setSponsors] = useState(initialSponsors);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);

  const active = costs.filter((c) => c.status !== "cancelado");
  const previsto = active.reduce((s, c) => s + Number(c.total), 0);
  const pago = costs.filter((c) => c.status === "pago").reduce((s, c) => s + Number(c.total), 0);
  const entrada = sponsors.reduce((s, x) => s + Number(x.amount ?? 0), 0);
  const saldo = entrada - previsto;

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

  async function setStatus(id: string, status: Status) {
    setCosts((cs) => cs.map((c) => (c.id === id ? { ...c, status } : c)));
    const { error } = await supabase.from("costs").update({ status }).eq("id", id);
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

  const input = "h-12 w-full rounded-xl border border-[#c9d5ef] bg-white px-3 text-[16px] focus:border-blue focus:outline-none";

  return (
    <main className="mx-auto max-w-3xl px-4 pb-20 pt-5">
      <dl className="grid grid-cols-2 gap-3">
        {[
          ["Custo previsto", previsto, "text-ink"],
          ["Já pago", pago, "text-ok"],
          ["Entrada patrocínio", entrada, "text-blue-strong"],
          [saldo >= 0 ? "Sobra" : "Falta", Math.abs(saldo), saldo >= 0 ? "text-ok" : "text-danger"],
        ].map(([k, v, cls]) => (
          <div key={k as string} className="rounded-2xl border border-[#dbe3f3] bg-white p-4">
            <dt className="text-[12px] font-bold uppercase tracking-wider text-ink-soft">{k}</dt>
            <dd className={`tabular mt-1 text-[22px] font-black ${cls}`}>{fmtBRL(v as number)}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-8 text-[13px] font-extrabold uppercase tracking-[0.25em] text-ink-soft">Patrocínio</h2>
      <ul className="mt-3 divide-y divide-[#eef2fa] rounded-2xl border border-[#dbe3f3] bg-white">
        {sponsors.map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-4 py-3">
            <span className="min-w-0 flex-1">
              <span className="block truncate font-bold">{s.name}</span>
              <span className="text-[13px] text-ink-soft">{s.tier_label}</span>
            </span>
            <label className="flex items-center gap-1.5">
              <span className="text-ink-soft">R$</span>
              <input defaultValue={s.amount ?? ""} inputMode="decimal" placeholder="0" onBlur={(e) => setAmount(s.id, e.target.value)}
                className="tabular h-11 w-28 rounded-lg border border-[#c9d5ef] px-2 text-right text-[16px] font-bold" aria-label={`Valor ${s.name}`} />
            </label>
          </li>
        ))}
      </ul>

      <div className="mt-8 flex items-center justify-between">
        <h2 className="text-[13px] font-extrabold uppercase tracking-[0.25em] text-ink-soft">Custos ({costs.length})</h2>
        {!adding && (
          <button onClick={() => setAdding(true)} className="flex h-11 items-center gap-1.5 rounded-xl bg-blue px-4 text-[15px] font-extrabold text-white">
            <IconPlus size={18} /> Item
          </button>
        )}
      </div>

      {adding && (
        <form action={add} className="mt-3 grid grid-cols-2 gap-2.5 rounded-2xl border-2 border-blue/40 bg-white p-4">
          <input name="item" required placeholder="Item (ex.: almoço 60 pessoas)" className={`${input} col-span-2`} />
          <select name="category" className={input} defaultValue="">
            <option value="">Categoria</option>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input name="supplier" placeholder="Fornecedor" className={input} />
          <label className="text-[13px] font-semibold text-ink-soft">Qtd<input name="qty" inputMode="decimal" defaultValue="1" className={input} /></label>
          <label className="text-[13px] font-semibold text-ink-soft">Valor unitário (R$)<input name="unit_price" inputMode="decimal" placeholder="0,00" className={input} /></label>
          <select name="status" className={`${input} col-span-2`} defaultValue="a_cotar">
            {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
          </select>
          <button type="button" onClick={() => setAdding(false)} className="h-12 rounded-xl border border-[#c9d5ef] font-bold text-ink-soft">Cancelar</button>
          <button disabled={busy} className="h-12 rounded-xl bg-blue font-extrabold text-white disabled:opacity-60">{busy ? "Salvando…" : "Salvar"}</button>
        </form>
      )}

      <ul className="mt-3 space-y-2.5">
        {costs.map((c) => (
          <li key={c.id} className="rounded-2xl border border-[#dbe3f3] bg-white p-4">
            <div className="flex items-start gap-3">
              <div className="min-w-0 flex-1">
                <p className={`font-extrabold leading-tight ${c.status === "cancelado" ? "text-ink-soft line-through" : ""}`}>{c.item}</p>
                <p className="mt-0.5 text-[13px] text-ink-soft">
                  {[c.category, c.supplier, `${Number(c.qty)} × ${fmtBRL(c.unit_price)}`].filter(Boolean).join(" · ")}
                </p>
              </div>
              <p className="tabular shrink-0 text-[17px] font-black">{fmtBRL(c.total)}</p>
            </div>
            <div className="mt-3 flex items-center gap-2">
              <select value={c.status} onChange={(e) => setStatus(c.id, e.target.value as Status)} aria-label="Status"
                className={`h-10 flex-1 rounded-lg border px-2 text-[14px] font-bold ${STATUS[c.status].cls}`}>
                {(Object.keys(STATUS) as Status[]).map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}
              </select>
              <button onClick={() => remove(c)} aria-label={`Apagar ${c.item}`} className="grid size-10 place-items-center rounded-lg text-ink-soft hover:bg-[#fdecec] hover:text-danger">
                <IconX size={18} />
              </button>
            </div>
          </li>
        ))}
        {costs.length === 0 && !adding && <li className="rounded-2xl border border-dashed border-[#c9d5ef] p-6 text-center text-ink-soft">Nenhum custo lançado ainda.</li>}
      </ul>
    </main>
  );
}
