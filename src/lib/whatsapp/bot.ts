import "server-only";
import { readFileSync } from "node:fs";
import path from "node:path";
import Anthropic from "@anthropic-ai/sdk";
import type { SupabaseClient } from "@supabase/supabase-js";
import { fmtDateLong, fmtTime } from "@/lib/format";
import type { Edition, ScheduleItem } from "@/lib/types";
import { editionVars, getCurrentEditionAdmin, type WaSettings } from "@/lib/whatsapp/context";
import { BOT_PROMPT } from "@/lib/whatsapp/prompt";
import { phoneVariants, sendWhatsApp } from "@/lib/whatsapp/send";

const MODEL = "claude-opus-5-5";
const BETAS: Anthropic.Beta.AnthropicBeta[] = ["server-side-fallback-2026-07-01"];
const TZ = "America/Sao_Paulo";

export type BotInput = {
  conversationId: string;
  channel: "privado" | "grupo";
  authorPhone: string | null;
  authorName: string | null;
  isTeam: boolean;
  mentioned: boolean;
};

let client: Anthropic | null = null;
const anthropic = () => (client ??= new Anthropic());

function faq() {
  try {
    return readFileSync(path.join(process.cwd(), "src/lib/whatsapp/faq.md"), "utf8").trim();
  } catch {
    return "";
  }
}

async function systemPrompt(db: SupabaseClient, e: Edition | null): Promise<Anthropic.Beta.BetaTextBlockParam[]> {
  let ed = "Não há edição publicada no momento.";
  if (e) {
    const v = await editionVars(db, e);
    const { data: sp } = await db.from("sponsors").select("name, tier_label").eq("edition_id", e.id).order("sort");
    const schedule = ((e.schedule ?? []) as ScheduleItem[]).map((s) => `- ${s.time}: ${s.title}${s.detail ? ` (${s.detail})` : ""}`).join("\n");
    ed = [
      `Edição: ${e.title} (#${String(e.number).padStart(2, "0")})`,
      `Data: ${fmtDateLong(e.starts_at)}, a partir das ${fmtTime(e.starts_at)}${e.ends_at ? `, até por volta das ${fmtTime(e.ends_at)}` : ""}`,
      `Local: ${e.venue_name ?? ""}${e.address ? ` – ${e.address}` : ""}`,
      e.access_notes ? `Acesso: ${e.access_notes}` : "",
      `Waze: ${v.waze}`,
      `Maps: ${v.maps}`,
      `Site (confirmação e programação): ${v.site}`,
      e.speaker_name ? `Palestrante: ${e.speaker_name}${e.speaker_role ? ` – ${e.speaker_role}` : ""}${e.speaker_topic ? `. Tema: ${e.speaker_topic}` : ""}` : "",
      schedule ? `Programação:\n${schedule}` : "",
      (sp ?? []).length ? `Patrocínio e apoio: ${(sp ?? []).map((s) => `${s.name}${s.tier_label ? ` (${s.tier_label})` : ""}`).join(", ")}` : "",
    ].filter(Boolean).join("\n");
  }
  const text = `${BOT_PROMPT}\n\n=== EDIÇÃO ATUAL ===\n${ed}\n\n=== FAQ ===\n${faq()}`;
  return [{ type: "text", text, cache_control: { type: "ephemeral" } }];
}

function nowLabel() {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }).format(new Date());
}

/* ---------------- ferramentas ---------------- */

const str = { type: "string" } as const;
const strOrNull = { type: ["string", "null"] } as const;
const tool = (name: string, description: string, props: Record<string, unknown>): Anthropic.Beta.BetaTool => ({
  name, description, strict: true,
  input_schema: { type: "object", properties: props, required: Object.keys(props), additionalProperties: false },
});

const TOOLS: Anthropic.Beta.BetaTool[] = [
  tool("buscar_convidado", "Consulta se uma pessoa está na lista da edição atual. Devolve só nome, empresa e status (nunca contato). Use o WhatsApp de quem está falando quando a pessoa perguntar dela mesma.", {
    nome: { ...strOrNull, description: "Nome (ou parte) para buscar, ou null" },
    whatsapp: { ...strOrNull, description: "Número com DDD, ou null" },
  }),
  tool("pedir_inclusao", "Registra o pedido da PRÓPRIA pessoa que está falando para entrar na lista e avisa a organização para aprovar. Só use depois do aceite (\"sim\") sobre o uso dos dados.", {
    nome_completo: str, whatsapp: str, empresa: str, cargo: str,
    instagram: { ...strOrNull, description: "@ do Instagram, ou null se não tiver" },
    quem_convidou: str,
    aceite_lgpd: { type: "boolean" },
  }),
  tool("chamar_organizacao", "Avisa a organização que alguém quer falar com eles (patrocínio, palestra, dúvida sem resposta no FAQ).", {
    assunto: str, resumo: str,
  }),
  tool("alerta_admin", "Alerta silencioso para a organização sobre comportamento suspeito ou assunto sensível. Não conte para a pessoa.", {
    motivo: str, resumo: str, whatsapp_da_pessoa: strOrNull,
  }),
  tool("registrar_opt_out", "A pessoa que está falando não quer mais receber mensagens automáticas.", {
    whatsapp: strOrNull,
  }),
];

type Ctx = { db: SupabaseClient; s: WaSettings; e: Edition | null; input: BotInput };

async function notifyAdmin(s: WaSettings, text: string) {
  await sendWhatsApp(s.admin_phone, text);
}

const peopleByPhone = async (db: SupabaseClient, phone: string) => {
  const v = phoneVariants(phone).map((p) => "+" + p);
  if (!v.length) return [];
  const { data } = await db.from("people").select("id, full_name, company").in("phone_e164", v);
  return data ?? [];
};

const STATUS_TXT: Record<string, string> = { confirmado: "confirmado(a)", aguardando: "pedido em análise pela organização", nao_vai: "não vai" };

async function runTool(ctx: Ctx, name: string, input: Record<string, unknown>): Promise<string> {
  const { db, s, e, input: who } = ctx;
  const author = who.authorPhone ? phoneVariants(who.authorPhone) : [];

  switch (name) {
    case "buscar_convidado": {
      if (!e) return "Não há edição aberta.";
      let people: { id: string; full_name: string; company: string | null }[] = [];
      if (input.whatsapp) people = await peopleByPhone(db, String(input.whatsapp));
      else if (input.nome && String(input.nome).trim().length >= 3) {
        const { data } = await db.from("people").select("id, full_name, company").ilike("full_name", `%${String(input.nome).trim()}%`).limit(5);
        people = data ?? [];
      }
      if (!people.length) return "Ninguém encontrado com esses dados na lista.";
      const { data: rs } = await db.from("rsvps").select("person_id, status").eq("edition_id", e.id).in("person_id", people.map((p) => p.id));
      const st = new Map((rs ?? []).map((r) => [r.person_id as string, r.status as string]));
      return people.map((p) => `${p.full_name}${p.company ? ` (${p.company})` : ""}: ${st.has(p.id) ? STATUS_TXT[st.get(p.id)!] ?? st.get(p.id) : "não está na lista desta edição"}`).join("\n");
    }

    case "pedir_inclusao": {
      if (!e) return "Erro: não há edição aberta para pedidos.";
      if (who.channel !== "privado") return "Erro: pedidos só pelo privado. Chame a pessoa no privado ou mande o link do site.";
      if (input.aceite_lgpd !== true) return "Erro: falta o aceite sobre o uso dos dados.";
      const phone = phoneVariants(String(input.whatsapp));
      if (!phone.length) return "Erro: WhatsApp inválido. Peça o número com DDD.";
      if (author.length && !phone.some((p) => author.includes(p))) return "Erro: só é possível registrar o próprio número de quem está falando. Para outras pessoas, use a resposta do FAQ sobre levar amigo.";
      const { data, error } = await db.rpc("request_rsvp_whatsapp", {
        p_edition_id: e.id, p_full_name: String(input.nome_completo), p_phone: phone[0],
        p_company: String(input.empresa), p_job_title: String(input.cargo), p_instagram: input.instagram ? String(input.instagram) : null,
        p_invited_by: String(input.quem_convidou), p_consent: true,
      });
      if (error) return `Erro ao registrar: ${error.message}`;
      const r = (Array.isArray(data) ? data[0] : data) as { request_id: string | null; already_confirmed: boolean };
      if (r.already_confirmed) return "Essa pessoa JÁ ESTÁ CONFIRMADA na lista. Avise que está tudo certo.";
      const insta = input.instagram ? ` – ${String(input.instagram).startsWith("@") ? "" : "@"}${input.instagram}` : "";
      await notifyAdmin(s, `📥 Pedido #${r.request_id} pelo WhatsApp: ${input.nome_completo} – ${input.empresa} – ${input.cargo}${insta} – convidado por ${input.quem_convidou}. Responda: aprovar ${r.request_id} ou recusar ${r.request_id}`);
      return `Pedido ${r.request_id} registrado e enviado para a organização aprovar. NÃO diga que está confirmado.`;
    }

    case "chamar_organizacao":
      await notifyAdmin(s, `📣 Querem falar com a organização\n${who.authorName ?? "Sem nome"} (${who.authorPhone ?? "?"}) · ${who.channel}\nAssunto: ${input.assunto}\n${input.resumo}`);
      return "Organização avisada.";

    case "alerta_admin":
      await notifyAdmin(s, `⚠️ Alerta do bot: ${input.motivo}\n${who.authorName ?? "Sem nome"} (${input.whatsapp_da_pessoa ?? who.authorPhone ?? "?"}) · ${who.channel}\n${input.resumo}`);
      return "Alerta enviado.";

    case "registrar_opt_out": {
      const v = author.length ? author : phoneVariants(String(input.whatsapp ?? ""));
      if (!v.length) return "Erro: número não identificado.";
      await db.from("whatsapp_opt_out").upsert(v.map((p) => ({ phone_e164: p })), { onConflict: "phone_e164", ignoreDuplicates: true });
      return "Opt-out registrado. A pessoa não recebe mais mensagens automáticas.";
    }
  }
  return `Ferramenta desconhecida: ${name}`;
}

/* ---------------- histórico ---------------- */

async function history(db: SupabaseClient, input: BotInput): Promise<Anthropic.Beta.BetaMessageParam[]> {
  const { data } = await db.from("whatsapp_messages").select("role, author_name, author_phone, text, created_at")
    .eq("conversation_id", input.conversationId).order("created_at", { ascending: false }).limit(20);
  const rows = (data ?? []).reverse();
  const msgs: Anthropic.Beta.BetaMessageParam[] = [];
  for (const r of rows) {
    const role = r.role as "user" | "assistant";
    const text = role === "user" && input.channel === "grupo" ? `${r.author_name ?? r.author_phone ?? "Alguém"}: ${r.text}` : (r.text as string);
    const last = msgs[msgs.length - 1];
    if (last && last.role === role && typeof last.content === "string") last.content += `\n${text}`; // mensagens seguidas viram uma
    else msgs.push({ role, content: text });
  }
  while (msgs.length && msgs[0].role !== "user") msgs.shift();
  const last = msgs[msgs.length - 1];
  if (!last || last.role !== "user") return [];
  const header = `[canal: ${input.channel} | contato: ${input.authorName ?? "sem nome"} (${input.authorPhone ?? "?"}) | equipe: ${input.isTeam ? "sim" : "não"} | mencionada: ${input.mentioned ? "sim" : "não"} | agora em Florianópolis: ${nowLabel()}]`;
  last.content = `${header}\n${last.content as string}`;
  return msgs;
}

async function addTokens(db: SupabaseClient, conversationId: string, inTok: number, outTok: number) {
  const { data } = await db.from("whatsapp_conversations").select("tokens_in, tokens_out").eq("id", conversationId).single();
  await db.from("whatsapp_conversations").update({
    tokens_in: Number(data?.tokens_in ?? 0) + inTok, tokens_out: Number(data?.tokens_out ?? 0) + outTok,
  }).eq("id", conversationId);
}

/** Responde à conversa. Devolve null quando não deve mandar nada. */
export async function runBot(db: SupabaseClient, s: WaSettings, input: BotInput): Promise<string | null> {
  if (!process.env.ANTHROPIC_API_KEY) return null;
  const e = await getCurrentEditionAdmin(db);
  const system = await systemPrompt(db, e);
  const messages = await history(db, input);
  if (!messages.length) return null;
  const ctx: Ctx = { db, s, e, input };
  let tin = 0, tout = 0;

  try {
    for (let i = 0; i < 6; i++) {
      const res = await anthropic().beta.messages.create({
        model: MODEL, max_tokens: 2000, betas: BETAS, fallbacks: "default",
        output_config: { effort: "low" }, system, tools: TOOLS, messages,
      });
      tin += (res.usage.input_tokens ?? 0) + (res.usage.cache_read_input_tokens ?? 0) + (res.usage.cache_creation_input_tokens ?? 0);
      tout += res.usage.output_tokens ?? 0;

      if (res.stop_reason === "refusal") {
        console.warn("[whatsapp bot] refusal", res.stop_details);
        return input.channel === "grupo" ? null : "Esse assunto eu não consigo responder por aqui. Vou deixar a organização avisada 😉";
      }
      if (res.stop_reason === "tool_use") {
        messages.push({ role: "assistant", content: res.content });
        const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
        for (const b of res.content) {
          if (b.type !== "tool_use") continue;
          let out: string, isError = false;
          try { out = await runTool(ctx, b.name, b.input as Record<string, unknown>); isError = out.startsWith("Erro"); }
          catch (err) { out = `Erro: ${(err as Error).message}`; isError = true; }
          results.push({ type: "tool_result", tool_use_id: b.id, content: out, is_error: isError });
        }
        messages.push({ role: "user", content: results });
        continue;
      }
      const text = res.content.filter((b) => b.type === "text").map((b) => (b as Anthropic.Beta.BetaTextBlock).text).join("\n").trim();
      if (!text || text === "[SILENCIO]" || text.includes("[SILENCIO]")) return null;
      return text;
    }
    return null;
  } catch (err) {
    console.error("[whatsapp bot]", err);
    return null;
  } finally {
    if (tin || tout) await addTokens(db, input.conversationId, tin, tout);
  }
}

/** "resumo do grupo": resume as últimas 24 h do grupo oficial para a equipe. */
export async function summarizeGroup(db: SupabaseClient, groupJid: string): Promise<string> {
  if (!process.env.ANTHROPIC_API_KEY) return "Falta a ANTHROPIC_API_KEY na Vercel.";
  const { data: conv } = await db.from("whatsapp_conversations").select("id").eq("jid", groupJid).maybeSingle();
  if (!conv) return "Ainda não tenho mensagens do grupo.";
  const since = new Date(Date.now() - 24 * 3600_000).toISOString();
  const { data } = await db.from("whatsapp_messages").select("author_name, author_phone, role, text, created_at")
    .eq("conversation_id", conv.id).gte("created_at", since).order("created_at").limit(400);
  if (!data?.length) return "Nada no grupo nas últimas 24 h.";
  const log = data.map((m) => `${m.role === "assistant" ? "Bot" : m.author_name ?? m.author_phone}: ${m.text}`).join("\n");
  const res = await anthropic().beta.messages.create({
    model: MODEL, max_tokens: 2000, betas: BETAS, fallbacks: "default", output_config: { effort: "low" },
    system: "Você resume conversas de grupo de WhatsApp para a equipe da Super Quarta. Português do Brasil, formato WhatsApp (sem markdown de site): *Resumo* em até 5 linhas e depois *Pendências* em tópicos (perguntas sem resposta, pedidos de entrada, reclamações). Não invente.",
    messages: [{ role: "user", content: `Mensagens das últimas 24 h:\n\n${log}` }],
  });
  await addTokens(db, conv.id, res.usage.input_tokens ?? 0, res.usage.output_tokens ?? 0);
  if (res.stop_reason === "refusal") return "Não consegui resumir agora.";
  return res.content.filter((b) => b.type === "text").map((b) => (b as Anthropic.Beta.BetaTextBlock).text).join("\n").trim() || "Sem resumo.";
}
