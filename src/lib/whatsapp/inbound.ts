import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { firstName } from "@/lib/format";
import { runBot, summarizeGroup } from "@/lib/whatsapp/bot";
import { getSettings, getTeam, type WaSettings } from "@/lib/whatsapp/context";
import { ownNumber, phoneVariants, sendWhatsApp } from "@/lib/whatsapp/send";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type Incoming = {
  id: string;
  jid: string;               // conversa: número@s.whatsapp.net ou grupo@g.us
  isGroup: boolean;
  fromMe: boolean;
  authorPhone: string | null; // só dígitos
  authorName: string | null;
  text: string;
  mentioned: string[];       // números mencionados
};

type Raw = {
  key?: { id?: string; remoteJid?: string; remoteJidAlt?: string; fromMe?: boolean; participant?: string; participantAlt?: string };
  pushName?: string;
  message?: {
    conversation?: string;
    extendedTextMessage?: { text?: string; contextInfo?: { mentionedJid?: string[] } };
    imageMessage?: { caption?: string };
    videoMessage?: { caption?: string };
  };
};

const digits = (jid?: string | null) => (jid ? jid.replace(/@.*$/, "").replace(/:\d+$/, "").replace(/\D/g, "") : null);

/** Converte o "messages.upsert" da Evolution em algo simples. Sem texto → null. */
export function parseUpsert(raw: unknown): Incoming | null {
  const d = raw as Raw | null;
  const k = d?.key;
  if (!d || !k?.id || !k.remoteJid) return null;
  const jid = k.remoteJid.endsWith("@lid") && k.remoteJidAlt ? k.remoteJidAlt : k.remoteJid;
  const isGroup = jid.endsWith("@g.us");
  const m = d.message ?? {};
  const text = (m.conversation ?? m.extendedTextMessage?.text ?? m.imageMessage?.caption ?? m.videoMessage?.caption ?? "").trim();
  if (!text) return null;
  const authorJid = isGroup ? (k.participant?.endsWith("@lid") && k.participantAlt ? k.participantAlt : k.participant) : jid;
  return {
    id: k.id, jid, isGroup, fromMe: !!k.fromMe,
    authorPhone: digits(authorJid),
    authorName: d.pushName?.trim() || null,
    text,
    mentioned: (m.extendedTextMessage?.contextInfo?.mentionedJid ?? []).map((j) => digits(j) ?? "").filter(Boolean),
  };
}

async function conversationId(db: SupabaseClient, jid: string, isGroup: boolean) {
  const { data } = await db.from("whatsapp_conversations")
    .upsert({ jid, kind: isGroup ? "grupo" : "privado" }, { onConflict: "jid" }).select("id").single();
  return data!.id as string;
}

async function saveAssistant(db: SupabaseClient, convId: string, text: string, id: string | null) {
  await db.from("whatsapp_messages").insert({ conversation_id: convId, role: "assistant", text, evolution_message_id: id });
}

/* ---------------- comandos da equipe (sem IA) ---------------- */

async function teamCommand(db: SupabaseClient, s: WaSettings, text: string, teamName: string): Promise<string | null> {
  const t = text.trim().toLowerCase().replace(/\s+/g, " ");

  if (t === "pausar bot") { await db.from("whatsapp_settings").update({ bot_paused: true }).eq("id", true); return "⏸️ Bot pausado. Para voltar: *voltar bot*"; }
  if (t === "voltar bot") { await db.from("whatsapp_settings").update({ bot_paused: false }).eq("id", true); return "▶️ Bot de volta."; }

  if (t === "pendentes") {
    const { data } = await db.from("whatsapp_requests").select("id, data, created_at, person:people(full_name, company)")
      .eq("status", "aberto").order("created_at");
    if (!data?.length) return "Nenhum pedido aberto 👌";
    return "📥 Pedidos abertos:\n" + data.map((r) => {
      const p = (r as unknown as { person: { full_name: string; company: string | null } }).person;
      const inv = (r.data as { invited_by?: string })?.invited_by;
      return `• #${r.id} ${p.full_name}${p.company ? ` – ${p.company}` : ""}${inv ? ` (convidado por ${inv})` : ""}`;
    }).join("\n") + "\n\nResponda: aprovar CODIGO ou recusar CODIGO";
  }

  if (t === "resumo do grupo") {
    if (!s.official_group_jid) return "O grupo oficial ainda não foi configurado no painel.";
    return await summarizeGroup(db, s.official_group_jid);
  }

  const m = t.match(/^(aprovar|recusar) #?([a-z0-9]{4,8})$/);
  if (!m) return null;
  return decideRequest(db, s, m[2], m[1] as "aprovar" | "recusar", teamName);
}

/** Aprova ou recusa um pedido do WhatsApp (comando no chat ou botão no painel). */
export async function decideRequest(db: SupabaseClient, _s: WaSettings, rawCode: string, action: "aprovar" | "recusar", teamName: string): Promise<string> {
  const code = rawCode.replace(/^#/, "").toUpperCase();
  const { data: req } = await db.from("whatsapp_requests")
    .select("id, status, rsvp_id, person:people(full_name, phone_e164)").eq("id", code).maybeSingle();
  if (!req) return `Não achei o pedido #${code}.`;
  const person = (req as unknown as { person: { full_name: string; phone_e164: string | null } }).person;
  if (req.status !== "aberto") return `O pedido #${code} já foi ${req.status}.`;
  const now = new Date().toISOString();

  if (action === "aprovar") {
    if (!req.rsvp_id) return `O pedido #${code} não tem inscrição ligada.`;
    const { error } = await db.from("rsvps").update({ status: "confirmado", authorized_by: teamName }).eq("id", req.rsvp_id);
    if (error) return `Erro ao aprovar: ${error.message}`;
    await db.from("whatsapp_requests").update({ status: "aprovado", decided_by: teamName, decided_at: now }).eq("id", code);
    const { count } = await db.from("whatsapp_outbox").select("id", { count: "exact", head: true }).eq("rsvp_id", req.rsvp_id).eq("kind", "confirmacao");
    return `✅ ${person.full_name} aprovado(a) e confirmado(a) na lista.` +
      (count ? " A confirmação vai sair pelo WhatsApp em até 1 minuto." : " ⚠️ A mensagem automática de confirmação está desligada: avise a pessoa.");
  }

  await db.from("whatsapp_requests").update({ status: "recusado", decided_by: teamName, decided_at: now }).eq("id", code);
  if (req.rsvp_id) await db.from("rsvps").update({ status: "nao_vai", notes: `Pedido #${code} recusado por ${teamName}` }).eq("id", req.rsvp_id);
  if (person.phone_e164) {
    await sendWhatsApp(person.phone_e164, `Oi, ${firstName(person.full_name)}! Dessa vez não conseguimos incluir você, a lista está fechada. A gente avisa nas próximas!`);
  }
  return `❌ Pedido #${code} (${person.full_name}) recusado. A pessoa foi avisada.`;
}

/* ---------------- entrada principal ---------------- */

export async function handleIncoming(db: SupabaseClient, msg: Incoming) {
  if (msg.fromMe || msg.jid === "status@broadcast" || msg.jid.endsWith("@broadcast") || msg.jid.endsWith("@newsletter")) return;

  const s = await getSettings(db);
  const isOfficial = msg.isGroup && msg.jid === s.official_group_jid;
  const isTeamGroup = msg.isGroup && msg.jid === s.team_group_jid;
  if (msg.isGroup && !isOfficial && !isTeamGroup) return;

  // salva (e descarta repetidos: a Evolution pode mandar o mesmo evento duas vezes)
  const convId = await conversationId(db, msg.jid, msg.isGroup);
  const { error: dup } = await db.from("whatsapp_messages").insert({
    conversation_id: convId, role: "user", author_phone: msg.authorPhone, author_name: msg.authorName,
    text: msg.text.slice(0, 4000), evolution_message_id: msg.id,
  });
  if (dup) return;

  const team = await getTeam(db);
  const variants = msg.authorPhone ? phoneVariants(msg.authorPhone) : [];
  const teamPhone = variants.find((p) => team.has(p) || p === s.admin_phone);
  const isTeam = !!teamPhone;
  const teamName = teamPhone ? team.get(teamPhone) ?? "Admin" : "";
  const reply = async (text: string, quote = false) => {
    const r = await sendWhatsApp(msg.jid, text, quote ? { quotedId: msg.id, quotedJid: msg.jid } : {});
    await saveAssistant(db, convId, text, r.ok ? r.id : null);
  };

  // SAIR (no privado)
  if (!msg.isGroup && /^(sair|parar|stop|descadastrar)[.!]?$/i.test(msg.text)) {
    if (variants.length) await db.from("whatsapp_opt_out").upsert(variants.map((p) => ({ phone_e164: p })), { onConflict: "phone_e164", ignoreDuplicates: true });
    await reply("Pronto! Você não vai mais receber nossas mensagens automáticas. 👋");
    return;
  }

  // comandos da equipe (privado ou grupo da equipe)
  if (isTeam && (!msg.isGroup || isTeamGroup)) {
    const out = await teamCommand(db, s, msg.text, teamName);
    if (out) { await reply(out); return; }
  }
  if (isTeamGroup) return; // no grupo da equipe o bot só atende comandos

  // o bot está ligado para este canal?
  if (s.bot_paused) return;
  if (msg.isGroup ? !s.bot_enabled_group : !s.bot_enabled_private) return;
  if (s.test_mode && !msg.isGroup && !isTeam) return; // modo teste: no privado, só responde à equipe

  // espera um pouco: se a pessoa mandar várias mensagens seguidas, responde uma vez só
  await sleep(msg.isGroup ? 4000 : 7000);
  const { data: newer } = await db.from("whatsapp_messages").select("evolution_message_id")
    .eq("conversation_id", convId).order("created_at", { ascending: false }).limit(1).single();
  if (newer && newer.evolution_message_id !== msg.id) return;

  let mentioned = false;
  if (msg.isGroup) {
    const me = await ownNumber();
    mentioned = !!me && msg.mentioned.some((n) => phoneVariants(n).includes(me) || n === me);
    // limite: no máximo 6 respostas por minuto no grupo
    const { count } = await db.from("whatsapp_messages").select("id", { count: "exact", head: true })
      .eq("conversation_id", convId).eq("role", "assistant").gte("created_at", new Date(Date.now() - 60_000).toISOString());
    if ((count ?? 0) >= 6) return;
  }

  const text = await runBot(db, s, {
    conversationId: convId, channel: msg.isGroup ? "grupo" : "privado",
    authorPhone: msg.authorPhone, authorName: msg.authorName, isTeam, mentioned,
  });
  if (text) await reply(text, msg.isGroup);
}
