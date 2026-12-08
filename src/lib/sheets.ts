import "server-only";

const TZ = "America/Sao_Paulo";

export type SheetRow = {
  createdAt: Date;
  invitedBy: string;
  fullName: string;
  phone: string;
  instagram: string;
  company: string;
  jobTitle: string;
  consent: boolean;
  wouldInvite: string;
  edition: number;
};

function stamp(d: Date) {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: TZ, day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    }).formatToParts(d).map((x) => [x.type, x.value]),
  );
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second}`;
}

/**
 * Envia a confirmação feita no site para a planilha do Google (Apps Script).
 * Falha silenciosa: a planilha é espelho, o banco é a fonte da verdade.
 */
export async function pushRsvpToSheet(row: SheetRow) {
  const url = process.env.GOOGLE_SHEETS_WEBHOOK_URL;
  const secret = process.env.GOOGLE_INTEGRATION_SECRET;
  if (!url || !secret) return;
  try {
    await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        secret,
        edition: row.edition,
        row: [
          stamp(row.createdAt), row.invitedBy, row.fullName, row.phone, row.instagram,
          row.company, row.jobTitle, row.consent ? "Sim" : "", row.wouldInvite, "site",
        ],
      }),
      redirect: "follow",
      signal: AbortSignal.timeout(10_000),
    });
  } catch (e) {
    console.error("[sheets] falha ao enviar linha", (e as Error).message);
  }
}
