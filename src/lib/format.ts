const TZ = "America/Sao_Paulo";

export const fmtDateLong = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long", day: "2-digit", month: "long" }).format(new Date(iso));

export const fmtDayMonth = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit" }).format(new Date(iso));

export const fmtTime = (iso: string) => {
  const p = new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).formatToParts(new Date(iso));
  const h = p.find((x) => x.type === "hour")?.value ?? "";
  const m = p.find((x) => x.type === "minute")?.value ?? "00";
  return m === "00" ? `${Number(h)}h` : `${Number(h)}h${m}`;
};

export const fmtWeekday = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, weekday: "long" }).format(new Date(iso));

export const fmtMonthName = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, month: "long" }).format(new Date(iso));

export const fmtDay = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit" }).format(new Date(iso));

export const fmtBRL = (n: number | null | undefined) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n ?? 0));

export const fmtDateTime = (iso: string) =>
  new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export const editionLabel = (n: number) => `#${String(n).padStart(2, "0")}`;

export const firstName = (full: string) => full.trim().split(/\s+/)[0] ?? "";

export const phoneDisplay = (e164: string | null) => {
  if (!e164) return "";
  const d = e164.replace(/\D/g, "").replace(/^55/, "");
  return d.length === 11 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length === 10 ? `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}` : e164;
};

export const siteUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export const stripAccents = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Hora atual para Server Components (renderizados por requisição/ISR). */
export const nowMs = () => Date.now();
