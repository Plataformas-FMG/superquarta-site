import "server-only";

/**
 * Cliente do WhatsApp (Evolution API v2). Tudo que fala com o provedor passa por aqui:
 * para trocar pela API oficial da Meta no futuro, só este arquivo muda.
 *
 * Referência (código oficial evolution-foundation/evolution-api):
 *  - POST /message/sendText/{instance}  body { number, text, delay?, linkPreview?, mentioned? }  header apikey
 *  - GET  /instance/connectionState/{instance} → { instance: { state: "open" | "close" | "connecting" } }
 *  - GET  /group/fetchAllGroups/{instance}?getParticipants=false
 *  - POST /webhook/set/{instance}  body { webhook: { enabled, url, events, byEvents, base64 } }
 */

type Cfg = { url: string; key: string; instance: string };

function cfg(): Cfg | null {
  const url = process.env.EVOLUTION_API_URL?.trim().replace(/\/$/, "");
  const key = process.env.EVOLUTION_API_KEY?.trim();
  const instance = process.env.EVOLUTION_INSTANCE?.trim() || "superquarta";
  return url && key ? { url, key, instance } : null;
}

export const whatsappConfigured = () => cfg() !== null;

async function call<T>(method: "GET" | "POST", path: string, body?: unknown): Promise<{ ok: boolean; status: number; data: T | null; text: string }> {
  const c = cfg();
  if (!c) return { ok: false, status: 0, data: null, text: "evolution_not_configured" };
  const res = await fetch(`${c.url}${path.replace("{instance}", encodeURIComponent(c.instance))}`, {
    method,
    headers: { apikey: c.key, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(20_000),
    cache: "no-store",
  });
  const text = await res.text();
  let data: T | null = null;
  try { data = JSON.parse(text) as T; } catch { /* resposta não-JSON */ }
  return { ok: res.ok, status: res.status, data, text: text.slice(0, 500) };
}

/** "48 99999-0000", "+55 48..." → "5548999990000". Grupo (…@g.us) passa direto. Inválido → null. */
export function toWhatsAppNumber(raw: string): string | null {
  if (raw.endsWith("@g.us")) return raw;
  let d = raw.replace(/@.*$/, "").replace(/\D/g, "").replace(/^0+/, "");
  if (d.length === 10 || d.length === 11) d = "55" + d;
  return /^55\d{10,11}$/.test(d) ? d : null;
}

export type SendResult = { ok: true; id: string | null } | { ok: false; error: string };

/** Envia texto para um número (55+DDD+número) ou grupo (…@g.us). */
export async function sendWhatsApp(to: string, text: string, opts: { mentioned?: string[]; quotedId?: string; quotedJid?: string } = {}): Promise<SendResult> {
  const number = toWhatsAppNumber(to);
  if (!number) return { ok: false, error: "telefone inválido" };
  const body: Record<string, unknown> = { number, text, linkPreview: false };
  if (opts.mentioned?.length) body.mentioned = opts.mentioned.map((m) => m.replace(/\D/g, "")).filter(Boolean);
  if (opts.quotedId) body.quoted = { key: { id: opts.quotedId, remoteJid: opts.quotedJid ?? number } };
  try {
    const r = await call<{ key?: { id?: string } }>("POST", "/message/sendText/{instance}", body);
    if (!r.ok) return { ok: false, error: `HTTP ${r.status}: ${r.text}` };
    return { ok: true, id: r.data?.key?.id ?? null };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}

/** Estado da conexão do chip: "open" = conectado. */
export async function connectionState(): Promise<string> {
  try {
    const r = await call<{ instance?: { state?: string } }>("GET", "/instance/connectionState/{instance}");
    return r.data?.instance?.state ?? (r.ok ? "desconhecido" : `erro ${r.status}`);
  } catch (e) {
    return `erro: ${(e as Error).message}`;
  }
}

/** Lista os grupos do chip (para achar o JID do grupo oficial). */
export async function listGroups(): Promise<{ id: string; subject: string }[]> {
  const r = await call<{ id: string; subject: string }[]>("GET", "/group/fetchAllGroups/{instance}?getParticipants=false");
  return Array.isArray(r.data) ? r.data.map((g) => ({ id: g.id, subject: g.subject })) : [];
}

/** Variações do mesmo celular: com e sem o 9 extra (o WhatsApp às vezes usa a forma antiga). */
export function phoneVariants(raw: string): string[] {
  const d = toWhatsAppNumber(raw);
  if (!d || d.includes("@")) return [];
  if (d.length === 13 && d[4] === "9") return [d, d.slice(0, 4) + d.slice(5)];
  if (d.length === 12 && /[6-9]/.test(d[4])) return [d, d.slice(0, 4) + "9" + d.slice(4)];
  return [d];
}

let ownCache: string | null | undefined;
/** Número do próprio chip (para saber quando o bot foi mencionado no grupo). */
export async function ownNumber(): Promise<string | null> {
  if (ownCache !== undefined) return ownCache;
  const c = cfg();
  if (!c) return null;
  try {
    const r = await call<{ ownerJid?: string; owner?: string; name?: string }[]>("GET", `/instance/fetchInstances?instanceName=${encodeURIComponent(c.instance)}`);
    const inst = Array.isArray(r.data) ? r.data[0] : null;
    const jid = inst?.ownerJid ?? inst?.owner ?? null;
    ownCache = jid ? jid.replace(/@.*$/, "").replace(/\D/g, "") : null;
  } catch {
    ownCache = null;
  }
  return ownCache;
}

/** Aponta o webhook da instância para o site. */
export async function setWebhook(url: string) {
  return call("POST", "/webhook/set/{instance}", {
    webhook: { enabled: true, url, byEvents: false, base64: false, events: ["MESSAGES_UPSERT", "CONNECTION_UPDATE"] },
  });
}
