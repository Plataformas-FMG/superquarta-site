import { getEditionBySlug } from "@/lib/data";
import { editionLabel, siteUrl } from "@/lib/format";

const icsDate = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

export async function GET(_req: Request, { params }: { params: Promise<{ slug: string }> }) {
  const e = await getEditionBySlug((await params).slug);
  if (!e) return new Response("Edição não encontrada", { status: 404 });
  const end = e.ends_at ?? new Date(new Date(e.starts_at).getTime() + 8 * 3600_000).toISOString();
  const url = `${siteUrl()}/edicoes/${e.slug}`;
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Floripa Mil Grau//Super Quarta//PT-BR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:superquarta-${e.number}@floripamilgrau`,
    `DTSTAMP:${icsDate(new Date().toISOString())}`,
    `DTSTART:${icsDate(e.starts_at)}`,
    `DTEND:${icsDate(end)}`,
    `SUMMARY:${esc(`Super Quarta ${editionLabel(e.number)} · ${e.title}`)}`,
    `LOCATION:${esc([e.venue_name, e.address].filter(Boolean).join(" · "))}`,
    `DESCRIPTION:${esc(`${e.access_notes ?? ""}\n${url}`)}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT2H",
    "ACTION:DISPLAY",
    "DESCRIPTION:Super Quarta hoje!",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="super-quarta-${String(e.number).padStart(2, "0")}.ics"`,
    },
  });
}
