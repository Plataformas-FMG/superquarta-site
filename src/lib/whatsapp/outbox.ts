import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Edition } from "@/lib/types";
import { editionVars, getTeam, renderText, type EditionVars, type WaSettings } from "@/lib/whatsapp/context";
import { sendWhatsApp, toWhatsAppNumber } from "@/lib/whatsapp/send";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const MAX_ATTEMPTS = 3;

type Tpl = { id: string; edition_id: string; kind: string; body: string; send_at: string };
type Rsvp = { id: string; status: string; kind: string; checked_in_at: string | null; person: { full_name: string; phone_e164: string | null } };

/**
 * (a) Templates com horário vencido e ativos → gera a fila de destinatários (uma vez por template).
 * Em modo teste não gera a fila real: manda uma prévia para a equipe e espera o modo teste ser desligado.
 */
export async function enqueueDueTemplates(db: SupabaseClient, s: WaSettings) {
  const { data: due } = await db
    .from("whatsapp_templates").select("id, edition_id, kind, body, send_at")
    .eq("active", true).is("queued_at", null).not("send_at", "is", null).lte("send_at", new Date().toISOString());
  const log: string[] = [];

  for (const t of (due ?? []) as Tpl[]) {
    if (s.test_mode) {
      // prévia única para a equipe (não marca como enviado: a fila real sai quando o modo teste for desligado)
      const team = await getTeam(db);
      for (const [phone, name] of team) {
        const kind = `teste_${t.kind}`;
        const { count } = await db.from("whatsapp_outbox").select("id", { count: "exact", head: true })
          .eq("edition_id", t.edition_id).eq("kind", kind).eq("to_phone", phone);
        if (count) continue;
        const { data: e } = await db.from("editions").select("*").eq("id", t.edition_id).single();
        const body = `🧪 [teste · ${t.kind}]\n\n` + renderText(t.body, await editionVars(db, e as Edition), name);
        await db.from("whatsapp_outbox").insert({ edition_id: t.edition_id, to_phone: phone, kind, body });
      }
      log.push(`${t.kind}: prévia para a equipe (modo teste)`);
      continue;
    }

    const { data: rs } = await db.from("rsvps")
      .select("id, status, kind, checked_in_at, person:people(full_name, phone_e164)")
      .eq("edition_id", t.edition_id).eq("kind", "convidado");
    const rows = (rs ?? []) as unknown as Rsvp[];
    const anyCheckin = rows.some((r) => r.checked_in_at);
    const target = rows.filter((r) => {
      if (t.kind === "pos_evento") return anyCheckin ? !!r.checked_in_at : r.status === "confirmado";
      if (t.kind === "pos_ausente") return anyCheckin && r.status === "confirmado" && !r.checked_in_at;
      return r.status === "confirmado";
    });
    const items = target
      .map((r) => ({ r, phone: r.person.phone_e164 ? toWhatsAppNumber(r.person.phone_e164) : null }))
      .filter((x) => x.phone)
      .map(({ r, phone }) => ({ edition_id: t.edition_id, rsvp_id: r.id, to_phone: phone!, kind: t.kind }));
    if (items.length) {
      const { error } = await db.from("whatsapp_outbox").upsert(items, { onConflict: "rsvp_id,kind", ignoreDuplicates: true });
      if (error) { log.push(`${t.kind}: erro ao enfileirar (${error.message})`); continue; }
    }
    await db.from("whatsapp_templates").update({ queued_at: new Date().toISOString() }).eq("id", t.id);
    log.push(`${t.kind}: ${items.length} na fila`);
  }
  return log;
}

/** (b) Envia até max_per_minute itens pendentes, com espera aleatória de 4 a 9 s entre eles. */
export async function processOutbox(db: SupabaseClient, s: WaSettings, budgetMs = 45_000) {
  const started = Date.now();
  const now = new Date().toISOString();
  const { data: pend } = await db.from("whatsapp_outbox")
    .select("id, edition_id, rsvp_id, to_phone, kind, body, attempts")
    .eq("status", "pendente").lte("scheduled_for", now)
    .order("scheduled_for", { ascending: true }).limit(s.max_per_minute);
  if (!pend?.length) return { sent: 0, skipped: 0, failed: 0 };

  const team = await getTeam(db);
  const { data: optOuts } = await db.from("whatsapp_opt_out").select("phone_e164");
  const blocked = new Set((optOuts ?? []).map((o) => o.phone_e164 as string));
  const varsCache = new Map<string, EditionVars>();
  let sent = 0, skipped = 0, failed = 0, first = true;

  for (const item of pend) {
    if (Date.now() - started > budgetMs) break;

    // "reserva" o item: outra execução do relógio não pega o mesmo
    const { data: claimed } = await db.from("whatsapp_outbox")
      .update({ attempts: item.attempts + 1, scheduled_for: new Date(Date.now() + 5 * 60_000).toISOString() })
      .eq("id", item.id).eq("status", "pendente").eq("attempts", item.attempts).select("id");
    if (!claimed?.length) continue;

    const phone = toWhatsAppNumber(item.to_phone);
    const skip = async (why: string) => {
      skipped++;
      await db.from("whatsapp_outbox").update({ status: "pulado", error: why }).eq("id", item.id);
    };
    if (!phone) { failed++; await db.from("whatsapp_outbox").update({ status: "erro", error: "telefone inválido" }).eq("id", item.id); continue; }
    if (blocked.has(phone)) { await skip("pediu para sair (SAIR)"); continue; }
    if (s.test_mode && !team.has(phone)) { await skip("modo teste: só envia para a equipe"); continue; }

    // monta o texto (confirmação e programadas guardam só o tipo; o texto sai do template)
    let body = item.body as string | null;
    if (!body && item.edition_id && item.rsvp_id) {
      const [{ data: tpl }, { data: rv }] = await Promise.all([
        db.from("whatsapp_templates").select("body").eq("edition_id", item.edition_id).eq("kind", item.kind).maybeSingle(),
        db.from("rsvps").select("person:people(full_name)").eq("id", item.rsvp_id).maybeSingle(),
      ]);
      if (!tpl) { await skip("template não encontrado"); continue; }
      if (!varsCache.has(item.edition_id)) {
        const { data: e } = await db.from("editions").select("*").eq("id", item.edition_id).single();
        varsCache.set(item.edition_id, await editionVars(db, e as Edition));
      }
      const person = (rv as unknown as { person: { full_name: string } } | null)?.person;
      body = renderText(tpl.body, varsCache.get(item.edition_id)!, person?.full_name);
    }
    if (!body) { await skip("mensagem vazia"); continue; }

    if (!first) await sleep(4000 + Math.random() * 5000);
    first = false;

    const r = await sendWhatsApp(phone, body);
    if (r.ok) {
      sent++;
      await db.from("whatsapp_outbox").update({ status: "enviado", body, sent_at: new Date().toISOString(), error: null }).eq("id", item.id);
    } else {
      failed++;
      const final = item.attempts + 1 >= MAX_ATTEMPTS;
      await db.from("whatsapp_outbox").update({
        status: final ? "erro" : "pendente",
        error: r.error.slice(0, 500),
        scheduled_for: new Date(Date.now() + 2 * 60_000).toISOString(),
      }).eq("id", item.id);
    }
  }
  return { sent, skipped, failed };
}
