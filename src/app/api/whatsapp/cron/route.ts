import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { sameSecret } from "@/lib/whatsapp/auth";
import { getSettings } from "@/lib/whatsapp/context";
import { enqueueDueTemplates, processOutbox } from "@/lib/whatsapp/outbox";

// chamado a cada minuto pelo pg_cron do Supabase
export const maxDuration = 60;
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!sameSecret(token, process.env.CRON_SECRET)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });

  const db = adminClient();
  const s = await getSettings(db);
  if (!s.enabled) return NextResponse.json({ ok: true, enabled: false });

  const queued = await enqueueDueTemplates(db, s);
  const result = await processOutbox(db, s);
  return NextResponse.json({ ok: true, test_mode: s.test_mode, queued, ...result });
}
