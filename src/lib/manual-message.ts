import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Edition } from "@/lib/types";
import { editionVars } from "@/lib/whatsapp/context";

/**
 * Mensagem de confirmação enviada à mão (painel). Devolve o texto com {nome} e {link}
 * para o navegador trocar pelo primeiro nome e pelo link pessoal de cada um.
 */
export async function manualTemplate(db: SupabaseClient, e: Edition) {
  const v = await editionVars(db, e);
  return [
    `Olá, {nome}! Sua presença na *Super Quarta ${e.title}* está confirmada ✅`,
    "",
    `📅 ${v.data}, a partir das ${v.hora}`,
    `📍 ${v.local}`,
    e.access_notes ? `🚗 ${e.access_notes}` : null,
    v.programacao ? `\n*Programação*\n${v.programacao}` : null,
    "",
    "Seu link com mapa, Waze e a lista de quem vai:",
    "{link}",
    "",
    "Qualquer dúvida, é só chamar por aqui. Até lá!",
  ].filter((l) => l !== null).join("\n");
}