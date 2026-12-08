import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";

/**
 * A planilha de confirmados busca aqui (Apps Script, gatilho de tempo) quem confirmou
 * pelo site/portaria/painel depois de `since`. Não precisa publicar o script como app da web.
 * Autenticação: header Authorization: Bearer GOOGLE_INTEGRATION_SECRET
 */
function authorized(req: NextRequest) {
  const secret = (process.env.GOOGLE_INTEGRATION_SECRET ?? "").trim();
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!secret || got.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(secret));
}

const stamp = (iso: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat("pt-BR", {
      timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric",
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false,
    }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]),
  );
  return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}:${p.second}`;
};

type Row = {
  created_at: string; invited_by: string | null; would_invite: string | null; source: string; status: string;
  person: { full_name: string; phone_e164: string | null; instagram: string | null; company: string | null; job_title: string | null; };
};

export async function GET(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const sp = req.nextUrl.searchParams;
  const db = adminClient();
  const { data: ed } = await db.from("editions").select("id").eq("number", Number(sp.get("edition"))).maybeSingle();
  if (!ed) return NextResponse.json({ ok: false, error: "edition_not_found" }, { status: 404 });

  let q = db
    .from("rsvps")
    .select("created_at, invited_by, would_invite, source, status, person:people(full_name, phone_e164, instagram, company, job_title)")
    .eq("edition_id", ed.id)
    .in("source", ["site", "portaria", "manual"])
    .order("created_at", { ascending: true })
    .limit(500);
  const since = sp.get("since");
  if (since && !Number.isNaN(Date.parse(since))) q = q.gt("created_at", since);
  const { data, error } = await q;
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 500 });

  const rows = (data ?? []) as unknown as Row[];
  return NextResponse.json({
    ok: true,
    last: rows.at(-1)?.created_at ?? since ?? null,
    // mesma ordem das colunas da planilha de respostas + ORIGEM
    rows: rows.map((r) => [
      stamp(r.created_at), r.invited_by ?? "", r.person.full_name, (r.person.phone_e164 ?? "").replace(/^\+?55/, ""), r.person.instagram ?? "",
      r.person.company ?? "", r.person.job_title ?? "", "Sim", r.would_invite ?? "", r.source,
    ]),
  });
}
