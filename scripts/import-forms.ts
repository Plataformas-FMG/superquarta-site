/**
 * Importa as respostas do Google Forms (CSV) para uma edição.
 *
 *   npx tsx scripts/import-forms.ts "caminho/respostas.csv" --edition 3 --dry-run
 *   npx tsx scripts/import-forms.ts "caminho/respostas.csv" --edition 3
 *
 * - Usa a mesma função do site (submit_rsvp): padroniza nome, normaliza WhatsApp
 *   e junta duplicatas pela pessoa (WhatsApp).
 * - Quem tem empresa "Floripa Mil Grau" entra como Equipe (dá pra trocar no painel).
 * - Gera import-report-<edição>.txt (fica fora do git).
 */
import { readFileSync, writeFileSync } from "node:fs";
import Papa from "papaparse";
import { config } from "dotenv";
import { createClient } from "@supabase/supabase-js";

config({ path: ".env.local" });

const args = process.argv.slice(2);
const file = args.find((a) => !a.startsWith("--"));
const edNum = Number(args[args.indexOf("--edition") + 1] || 0);
const dryRun = args.includes("--dry-run");
if (!file || !edNum) {
  console.error('Uso: npx tsx scripts/import-forms.ts "arquivo.csv" --edition 3 [--dry-run]');
  process.exit(1);
}

type Row = Record<string, string>;
const csv = readFileSync(file, "utf8").replace(/^﻿/, "");
const { data, meta } = Papa.parse<Row>(csv, { header: true, skipEmptyLines: true });
const headers = meta.fields ?? [];

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase();
const col = (...keys: string[]) => headers.find((h) => keys.some((k) => norm(h).includes(k)));
const C = {
  ts: col("CARIMBO", "TIMESTAMP"),
  invited: col("CONVIDOU"),
  name: col("NOME"),
  phone: col("WHATSAPP", "TELEFONE"),
  ig: col("INSTAGRAM"),
  company: col("EMPRESA"),
  job: col("CARGO"),
  consent: col("ACEITO"),
  would: col("CONVIDARIA"),
};
for (const [k, v] of Object.entries(C)) if (!v) console.warn(`! coluna não encontrada: ${k}`);

const phoneKey = (p: string) => {
  let d = p.replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return /^55\d{10,11}$/.test(d) ? `+${d}` : null;
};
const parseTs = (s?: string) => {
  const m = s?.match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
  return m ? `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:${m[6] ?? "00"}-03:00` : null;
};
const g = (r: Row, k?: string) => (k ? (r[k] ?? "").trim() : "");

const report: string[] = [];
const seen = new Map<string, number>();
const valid: { line: number; r: Row; phone: string }[] = [];

data.forEach((r, i) => {
  const line = i + 2;
  const name = g(r, C.name);
  const phone = phoneKey(g(r, C.phone));
  if (!name) return report.push(`linha ${line}: sem nome — ignorada`);
  if (!phone) return report.push(`linha ${line}: ${name} — WhatsApp inválido ("${g(r, C.phone)}") — ignorada, cadastrar manualmente`);
  if (!g(r, C.consent)) report.push(`linha ${line}: ${name} — sem aceite marcado (importado mesmo assim, o form exigia)`);
  if (seen.has(phone)) report.push(`linha ${line}: ${name} — mesmo WhatsApp da linha ${seen.get(phone)} → vai juntar na mesma pessoa`);
  seen.set(phone, line);
  valid.push({ line, r, phone });
});

console.log(`\n${data.length} respostas no CSV · ${valid.length} válidas · ${seen.size} pessoas únicas`);

async function main() {
  if (dryRun) {
    valid.slice(0, 5).forEach(({ r }) => console.log(`  ex.: ${g(r, C.name)} · ${g(r, C.company)} · convidado por ${g(r, C.invited)}`));
    console.log("\n(dry-run: nada foi gravado)");
    finish();
    return;
  }
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Configure NEXT_PUBLIC_SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY no .env.local");
  const db = createClient(url, key, { auth: { persistSession: false } });

  const { data: ed, error: edErr } = await db.from("editions").select("id, title").eq("number", edNum).single();
  if (edErr || !ed) throw new Error(`Edição #${edNum} não encontrada`);
  console.log(`Importando para #${edNum} · ${ed.title}…`);

  let created = 0, updated = 0, failed = 0;
  for (const { line, r } of valid) {
    const company = g(r, C.company);
    const { data: res, error } = await db.rpc("submit_rsvp", {
      p_edition_id: ed.id,
      p_full_name: g(r, C.name),
      p_phone: g(r, C.phone),
      p_instagram: g(r, C.ig) || null,
      p_company: company || null,
      p_job_title: g(r, C.job) || null,
      p_invited_by: g(r, C.invited) || null,
      p_would_invite: g(r, C.would) || null,
      p_consent: true,
      p_source: "import",
      p_created_at: parseTs(g(r, C.ts)),
      p_kind: /floripa\s*mil\s*grau/i.test(company) ? "equipe" : null,
    });
    if (error) {
      failed++;
      report.push(`linha ${line}: ${g(r, C.name)} — ERRO ${error.message}`);
    } else if (res?.[0]?.was_new) created++;
    else updated++;
  }
  console.log(`✔ ${created} novos · ${updated} atualizados/duplicados · ${failed} erros`);
  finish();
}

function finish() {
  const out = `import-report-${edNum}.txt`;
  writeFileSync(out, report.join("\n") + "\n");
  console.log(report.length ? `\n${report.length} observações em ${out}:\n` + report.map((l) => "  " + l).join("\n") : "\nSem observações.");
}

main().catch((e) => {
  console.error("✖", e.message);
  process.exit(1);
});
