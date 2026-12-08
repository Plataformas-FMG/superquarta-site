import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { revalidatePath } from "next/cache";
import { adminClient } from "@/lib/supabase/admin";

/**
 * Recebe respostas do Google Forms antigo (Apps Script → POST aqui).
 * Autenticação: header Authorization: Bearer GOOGLE_INTEGRATION_SECRET
 */
function authorized(req: NextRequest) {
  const secret = (process.env.GOOGLE_INTEGRATION_SECRET ?? "").trim();
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!secret || got.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(secret));
}

type Body = {
  edition_number?: number;
  timestamp?: string;
  invited_by?: string;
  full_name?: string;
  phone?: string;
  instagram?: string;
  company?: string;
  job_title?: string;
  consent?: string | boolean;
  would_invite?: string;
};

const parseTs = (s?: string) => {
  const m = s?.match(/(\d{2})\/(\d{2})\/(\d{4})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
  return m ? `${m[3]}-${m[2]}-${m[1]}T${m[4]}:${m[5]}:${m[6] ?? "00"}-03:00` : null;
};

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as Body;
  const db = adminClient();

  const { data: ed } = await db.from("editions").select("id, slug").eq("number", Number(b.edition_number)).maybeSingle();
  if (!ed) return NextResponse.json({ ok: false, error: "edition_not_found" }, { status: 404 });

  const { data, error } = await db.rpc("submit_rsvp", {
    p_edition_id: ed.id,
    p_full_name: b.full_name ?? "",
    p_phone: b.phone ?? "",
    p_instagram: b.instagram || null,
    p_company: b.company || null,
    p_job_title: b.job_title || null,
    p_invited_by: b.invited_by || null,
    p_would_invite: b.would_invite || null,
    p_consent: b.consent === true || (typeof b.consent === "string" && b.consent.trim() !== ""),
    p_source: "google_form",
    p_created_at: parseTs(b.timestamp),
  });
  if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 422 });

  revalidatePath("/");
  revalidatePath(`/edicoes/${ed.slug}`);
  return NextResponse.json({ ok: true, was_new: data?.[0]?.was_new ?? null });
}
