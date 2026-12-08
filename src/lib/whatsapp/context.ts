import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { firstName, fmtTime, siteUrl } from "@/lib/format";
import type { Edition, ScheduleItem } from "@/lib/types";

export type WaSettings = {
  enabled: boolean;
  test_mode: boolean;
  admin_phone: string;
  official_group_jid: string | null;
  team_group_jid: string | null;
  bot_enabled_private: boolean;
  bot_enabled_group: boolean;
  bot_paused: boolean;
  max_per_minute: number;
  connection_state: string | null;
};

export async function getSettings(db: SupabaseClient): Promise<WaSettings> {
  const { data } = await db.from("whatsapp_settings").select("*").eq("id", true).single();
  return data as WaSettings;
}

/** Equipe do bot: telefone (só dígitos) → nome. */
export async function getTeam(db: SupabaseClient): Promise<Map<string, string>> {
  const { data } = await db.from("whatsapp_team").select("phone_e164, name");
  return new Map((data ?? []).map((t) => [t.phone_e164 as string, t.name as string]));
}

/** Edição "atual" para o bot: a próxima publicada; se não houver, a mais recente. */
export async function getCurrentEditionAdmin(db: SupabaseClient): Promise<Edition | null> {
  const cutoff = new Date(Date.now() - 18 * 3600_000).toISOString();
  const { data: next } = await db.from("editions").select("*").eq("status", "publicada").gte("starts_at", cutoff)
    .order("starts_at", { ascending: true }).limit(1).maybeSingle();
  if (next) return next as Edition;
  const { data: last } = await db.from("editions").select("*").neq("status", "rascunho")
    .order("starts_at", { ascending: false }).limit(1).maybeSingle();
  return (last as Edition) ?? null;
}

export type EditionVars = Record<string, string>;

const TZ = "America/Sao_Paulo";
const weekdayDate = (iso: string) => {
  const w = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long" }).format(new Date(iso)).replace("-feira", "");
  const d = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit" }).format(new Date(iso));
  return `${w.charAt(0).toUpperCase()}${w.slice(1)}, ${d}`;
};

/** Variáveis dos textos: {site} {waze} {maps} {data} {hora} {local} {palestrante} {patrocinador} {edicao} {programacao}. */
export async function editionVars(db: SupabaseClient, e: Edition): Promise<EditionVars> {
  const { data: sp } = await db.from("sponsors").select("name, tier, sort").eq("edition_id", e.id).order("sort");
  const main = (sp ?? []).find((s) => s.tier === "super") ?? (sp ?? [])[0];
  const q = encodeURIComponent(e.maps_query || e.address || e.venue_name || "");
  const schedule = (e.schedule ?? []) as ScheduleItem[];
  return {
    site: siteUrl(),
    waze: `https://waze.com/ul?q=${q}&navigate=yes`,
    maps: `https://www.google.com/maps/search/?api=1&query=${q}`,
    data: weekdayDate(e.starts_at),
    hora: fmtTime(e.starts_at),
    local: [e.venue_name, e.address?.split("—")[0]?.trim()].filter(Boolean).join(" – "),
    palestrante: e.speaker_name ?? "",
    patrocinador: main?.name ?? "Floripa Mil Grau",
    edicao: e.title,
    programacao: schedule.map((s) => `• ${s.time} – ${s.title}`).join("\n"),
  };
}

/** Troca {chave} pelo valor; {nome} vira o primeiro nome. Chave desconhecida fica como está. */
export function renderText(body: string, vars: EditionVars, fullName?: string | null) {
  const all: EditionVars = { ...vars, nome: fullName ? firstName(fullName) : "" };
  return body
    .replace(/\{(\w+)\}/g, (m, k: string) => (k in all ? all[k] : m))
    .replace(/^(\S+), /, (m, w: string) => (w === "" ? "" : m)) // "{nome}, ..." sem nome não deixa vírgula solta
    .trim();
}
