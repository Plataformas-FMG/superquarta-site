import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Edition } from "@/lib/types";
import { editionVars } from "@/lib/whatsapp/context";

/** Trechos prontos que o vendedor pode inserir numa mensagem própria ({chave} → texto). */
export type MessageBlocks = Record<"data" | "local" | "como_chegar" | "programacao" | "site" | "pix", string>;
export type MessageKind = "pre" | "confirmacao" | "pos" | "pos_agradece";
export type ManualKit = { presets: Record<MessageKind, string>; blocks: MessageBlocks; hasPix: boolean };

/**
 * Textos do envio manual. Os modelos já vêm com os dados da edição;
 * sobram {nome} e {link}, que o navegador troca para cada pessoa.
 * Só o "Pós + agradecimentos" leva a chave Pix (contribuição "colabore com quanto quiser, se quiser");
 * nos demais ela entra apenas se o vendedor inserir {pix}.
 */
export async function manualKit(db: SupabaseClient, e: Edition): Promise<ManualKit> {
  const [v, { data: st }] = await Promise.all([
    editionVars(db, e),
    db.from("whatsapp_settings").select("pix_key, pix_name").eq("id", true).maybeSingle(),
  ]);
  const pixKey = (st as { pix_key?: string | null } | null)?.pix_key?.trim() || "";
  const pixName = (st as { pix_name?: string | null } | null)?.pix_name?.trim() || "";
  const lines = (...l: (string | null | false | undefined)[]) => l.filter((x) => x !== null && x !== false && x !== undefined).join("\n");

  const blocks: MessageBlocks = {
    data: `📅 ${v.data}, a partir das ${v.hora}`,
    local: `📍 ${v.local}`,
    como_chegar: lines(`📍 ${v.local}`, e.access_notes && `🚗 ${e.access_notes}`, `Google Maps: ${v.maps}`, `Waze: ${v.waze}`),
    programacao: v.programacao ? `*Programação*\n${v.programacao}` : "",
    site: v.site,
    pix: pixKey ? `💳 Chave Pix: ${pixKey}${pixName ? ` (${pixName})` : ""}` : "",
  };

  const confirmacao = lines(
    `Olá, {nome}! Sua presença na *Super Quarta ${e.title}* está confirmada ✅`,
    "",
    blocks.data,
    blocks.local,
    e.access_notes && `🚗 ${e.access_notes}`,
    blocks.programacao && `\n${blocks.programacao}`,
    "",
    "Seu link com mapa, Waze e a lista de quem vai:",
    "{link}",
    "",
    "Qualquer dúvida, é só chamar por aqui. Até lá!",
  );

  const pre = lines(
    `Olá, {nome}! Passando para lembrar da *Super Quarta ${e.title}* 🔵`,
    "",
    blocks.data,
    blocks.local,
    e.access_notes && `🚗 ${e.access_notes}`,
    "",
    "Seu link com como chegar e a lista de quem vai:",
    "{link}",
    "",
    "Te esperamos lá!",
  );

  const pos = lines(
    `Olá, {nome}! Obrigado por estar com a gente na *Super Quarta ${e.title}* 💙`,
    "",
    "Foi muito bom ter você lá. Esperamos que tenha feito boas conexões!",
    "Em breve contamos as novidades da próxima edição.",
    "",
    "Abraço da equipe Floripa Mil Grau",
  );

  // texto escrito pela equipe para a Edição de Verão (patrocínio Grupo Emanoel)
  const pos_agradece = lines(
    "Fala, {nome}! Tudo certo?",
    "",
    "Passando pra agradecer sua presença na Super Quarta do Floripa Mil Grau ontem 🔥 Foi muito bom ter você com a gente, e esperamos que tenha saído de lá com boas conexões.",
    "",
    `A ${e.title.toLowerCase()} foi um oferecimento do *${v.patrocinador}*, referência em construção e incorporação em Palhoça e Floripa. Aproveita e segue lá o @grupoemanoel pra ficar ligado nos lançamentos e novidades deles 🙌`,
    "",
    ...(blocks.pix
      ? ['Como a Super Quarta roda no formato colaborativo *"colabore com quanto quiser, se quiser"*, se você ainda quiser contribuir, é só usar a chave Pix abaixo. Qualquer valor ajuda a fazer as próximas edições acontecerem 💙', blocks.pix, ""]
      : []),
    "E agora conta pra nós, o que mais curtiu no evento?",
    "",
    "Bora que 2027 promete! 🚀",
    "*Floripa Mil Grau*",
  );

  return { presets: { pre, confirmacao, pos, pos_agradece }, blocks, hasPix: Boolean(pixKey) };
}

/** Só a mensagem de confirmação (usada no card do convidado). */
export async function manualTemplate(db: SupabaseClient, e: Edition) {
  return (await manualKit(db, e)).presets.confirmacao;
}
