/**
 * Importa o histórico da Super Quarta (pasta gerada da planilha Controle Geral):
 * edições #01/#02, pessoas, presenças (rsvps) e custos.
 *
 *   npx tsx scripts/import-historico.ts data/historico [--dry-run]
 *
 * - Pessoas são casadas com quem já está no banco pelo WhatsApp e, sem WhatsApp, pelo nome.
 * - Presenças que já existem no banco (ex.: #03 vinda do formulário) não são sobrescritas.
 * - "atracao" entra como equipe. "foi = true" vira check-in na data da edição.
 */
import { readFileSync } from "node:fs";
import Papa from "papaparse";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });
const dir = process.argv[2];
const dry = process.argv.includes("--dry-run");
if (!dir) throw new Error("Uso: npx tsx scripts/import-historico.ts data/historico [--dry-run]");

const read = <T,>(f: string) =>
  Papa.parse<T>(readFileSync(`${dir}/${f}`, "utf8").replace(/^﻿/, ""), { header: true, skipEmptyLines: true }).data;

const key = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\s+/g, " ").trim();

type E = { id: string; numero: string; data: string; hora_inicio: string; nome: string; observacao: string };
type P = { id: string; nome: string; empresa: string; cargo: string; whatsapp: string; email: string; instagram: string };
type R = { edicao: string; person_id: string; quem_convidou: string; tipo: string; status: string; foi: string; origem: string; respondeu_em: string; empresa_na_edicao: string; cargo_na_edicao: string; observacao: string };
type C = { edicao: string; categoria: string; item: string; fornecedor: string; qtd: string; valor_unitario: string; total: string; valor_pago: string; status: string; observacao: string };

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

async function main() {
  const editions = read<E>("editions.csv");
  const people = read<P>("people.csv");
  const rsvps = read<R>("rsvps.csv");
  const costs = read<C>("costs.csv");

  // ---- edições ----
  const { data: dbEd } = await db.from("editions").select("id, number, starts_at");
  const edByNum = new Map<number, { id: string; starts_at: string }>((dbEd ?? []).map((e) => [e.number, e]));
  for (const e of editions) {
    const n = Number(e.numero);
    if (edByNum.has(n)) continue;
    const row = {
      id: e.id, number: n, slug: n.toString().padStart(2, "0"), title: `Edição #${n.toString().padStart(2, "0")}`,
      starts_at: `${e.data}T${e.hora_inicio || "12:00"}:00-03:00`, status: "encerrada", rsvp_open: false,
    };
    console.log("edição nova:", row.title, row.starts_at);
    if (!dry) {
      const { error } = await db.from("editions").insert(row);
      if (error) throw error;
    }
    edByNum.set(n, { id: e.id, starts_at: row.starts_at });
  }

  // ---- pessoas ----
  const { data: dbP } = await db.from("people").select("id, full_name, phone_e164, email, instagram, company, job_title");
  const byPhone = new Map((dbP ?? []).filter((p) => p.phone_e164).map((p) => [p.phone_e164 as string, p]));
  const byName = new Map((dbP ?? []).map((p) => [key(p.full_name), p]));
  const map = new Map<string, string>(); // id do zip -> id no banco
  let novos = 0, atualizados = 0;
  for (const p of people) {
    const phone = p.whatsapp?.trim() || null;
    const found = (phone && byPhone.get(phone)) || byName.get(key(p.nome));
    if (found) {
      map.set(p.id, found.id);
      const patch: Record<string, string> = {};
      if (!found.email && p.email) patch.email = p.email.trim().toLowerCase();
      if (!found.instagram && p.instagram) patch.instagram = p.instagram.replace(/^@/, "");
      if (!found.company && p.empresa) patch.company = p.empresa;
      if (!found.job_title && p.cargo) patch.job_title = p.cargo;
      if (!found.phone_e164 && phone && !byPhone.has(phone)) {
        patch.phone_e164 = phone;
        byPhone.set(phone, found);
      }
      if (Object.keys(patch).length) {
        atualizados++;
        if (!dry) await db.from("people").update(patch).eq("id", found.id);
      }
    } else {
      novos++;
      map.set(p.id, p.id);
      if (!dry) {
        const { error } = await db.from("people").insert({
          id: p.id, full_name: p.nome, phone_e164: phone, email: p.email?.trim().toLowerCase() || null,
          instagram: p.instagram?.replace(/^@/, "") || null, company: p.empresa || null, job_title: p.cargo || null,
        });
        if (error) throw new Error(`${p.nome}: ${error.message}`);
      }
      const rec = { id: p.id, full_name: p.nome, phone_e164: phone, email: null, instagram: null, company: p.empresa || null, job_title: p.cargo || null };
      if (phone) byPhone.set(phone, rec);
      byName.set(key(p.nome), rec);
    }
  }
  console.log(`pessoas: ${novos} novas, ${atualizados} completadas, ${people.length - novos} já existiam`);

  // ---- presenças ----
  const { data: dbR } = await db.from("rsvps").select("edition_id, person_id");
  const have = new Set((dbR ?? []).map((r) => `${r.edition_id}:${r.person_id}`));
  const ins: Record<string, unknown>[] = [];
  for (const r of rsvps) {
    const ed = edByNum.get(Number(r.edicao));
    const pid = map.get(r.person_id);
    if (!ed || !pid || have.has(`${ed.id}:${pid}`)) continue;
    have.add(`${ed.id}:${pid}`);
    ins.push({
      edition_id: ed.id, person_id: pid,
      status: r.status || "confirmado",
      kind: r.tipo === "convidado" ? "convidado" : "equipe",
      invited_by: r.quem_convidou || null,
      source: r.origem?.startsWith("formulario") ? "google_form" : "import",
      checked_in_at: r.foi === "true" ? ed.starts_at : null,
      consent_at: r.origem?.startsWith("formulario") ? (r.respondeu_em ? `${r.respondeu_em.replace(" ", "T")}:00-03:00` : ed.starts_at) : null,
      notes: r.observacao || null,
      ...(r.respondeu_em ? { created_at: `${r.respondeu_em.replace(" ", "T")}:00-03:00` } : {}),
    });
  }
  console.log(`presenças novas: ${ins.length}`);
  if (!dry && ins.length) {
    const { error } = await db.from("rsvps").insert(ins);
    if (error) throw error;
  }

  // ---- custos (#03) ----
  const { count } = await db.from("costs").select("id", { count: "exact", head: true });
  if ((count ?? 0) > 0) {
    console.log(`custos: já existem ${count} no banco, pulei`);
  } else {
    const rows = costs.map((c) => {
      const qty = Number(c.qtd) || 1;
      const unit = c.valor_unitario ? Number(c.valor_unitario) : c.total ? Number(c.total) / qty : 0;
      return {
        edition_id: edByNum.get(Number(c.edicao))!.id, item: c.item, category: c.categoria || null, supplier: c.fornecedor || null,
        qty, unit_price: unit, status: c.status || "a_cotar", notes: c.observacao || null,
        paid_amount: c.valor_pago ? Number(c.valor_pago) : null,
      };
    });
    console.log(`custos: ${rows.length}`);
    if (!dry) {
      const { error } = await db.from("costs").insert(rows);
      if (error) throw error;
    }
  }
  console.log(dry ? "(simulação, nada gravado)" : "pronto");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
