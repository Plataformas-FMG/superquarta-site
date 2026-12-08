"use server";

import { revalidatePath } from "next/cache";
import { requireStaff } from "@/lib/staff";
import { adminClient } from "@/lib/supabase/admin";
import { siteUrl } from "@/lib/format";
import { editionVars, getSettings, renderText } from "@/lib/whatsapp/context";
import { decideRequest } from "@/lib/whatsapp/inbound";
import { connectionState, listGroups, sendWhatsApp, setWebhook, toWhatsAppNumber, whatsappConfigured } from "@/lib/whatsapp/send";
import type { Edition } from "@/lib/types";

type R = { ok: boolean; message: string };

async function staffOrThrow() {
  const { isStaff, user } = await requireStaff();
  if (!isStaff) throw new Error("sem acesso");
  return user;
}

/** Ações que mudam algo: perfil "só visualização" não pode. */
async function editorOrThrow() {
  const { canEdit, user } = await requireStaff();
  if (!canEdit) throw new Error("Seu acesso é só de visualização.");
  return user;
}

export type WaStatus = { configured: boolean; state: string; groups: { id: string; subject: string }[] };

/** Estado do chip + lista de grupos (para escolher o grupo oficial). */
export async function waStatus(): Promise<WaStatus> {
  await staffOrThrow();
  if (!whatsappConfigured()) return { configured: false, state: "sem configuração", groups: [] };
  const [state, groups] = await Promise.all([connectionState(), listGroups().catch(() => [])]);
  await adminClient().from("whatsapp_settings").update({ connection_state: state, connection_at: new Date().toISOString() }).eq("id", true);
  return { configured: true, state, groups: groups.sort((a, b) => (a.subject ?? "").localeCompare(b.subject ?? "", "pt-BR")) };
}

/** Aponta o webhook da Evolution para o site. */
export async function waConfigureWebhook(): Promise<R> {
  await editorOrThrow();
  const secret = process.env.EVOLUTION_WEBHOOK_SECRET?.trim();
  if (!secret) return { ok: false, message: "Falta a variável EVOLUTION_WEBHOOK_SECRET na Vercel." };
  const r = await setWebhook(`${siteUrl()}/api/whatsapp/webhook?token=${encodeURIComponent(secret)}`);
  return r.ok ? { ok: true, message: "Webhook configurado ✔" } : { ok: false, message: `Erro ${r.status}: ${r.text}` };
}

/** Envia um template (com dados reais da edição) para um número, só para teste. */
export async function waSendTest(templateId: string, phone: string, name: string): Promise<R> {
  await editorOrThrow();
  const to = toWhatsAppNumber(phone);
  if (!to) return { ok: false, message: "Número inválido (use DDD + número)." };
  const db = adminClient();
  const { data: t } = await db.from("whatsapp_templates").select("kind, body, edition_id").eq("id", templateId).single();
  if (!t) return { ok: false, message: "Template não encontrado." };
  const { data: e } = await db.from("editions").select("*").eq("id", t.edition_id).single();
  const body = `🧪 [teste · ${t.kind}]\n\n` + renderText(t.body, await editionVars(db, e as Edition), name || "Teste");
  const r = await sendWhatsApp(to, body);
  await db.from("whatsapp_outbox").insert({
    edition_id: t.edition_id, to_phone: to, kind: `teste_${t.kind}`, body,
    status: r.ok ? "enviado" : "erro", error: r.ok ? null : r.error, sent_at: r.ok ? new Date().toISOString() : null, attempts: 1,
  });
  return r.ok ? { ok: true, message: "Enviado ✔" } : { ok: false, message: r.error };
}

/** Aprovar / recusar pelo painel (mesmo efeito do comando no WhatsApp). */
export async function waDecide(code: string, action: "aprovar" | "recusar"): Promise<R> {
  const user = await editorOrThrow();
  const db = adminClient();
  const { data: st } = await db.from("staff").select("name").eq("email", user.email ?? "").maybeSingle();
  const who = (st?.name as string | undefined) ?? user.email ?? "Equipe";
  const msg = await decideRequest(db, await getSettings(db), code, action, who);
  revalidatePath("/equipe/whatsapp");
  return { ok: !msg.startsWith("Erro") && !msg.startsWith("Não"), message: msg };
}
