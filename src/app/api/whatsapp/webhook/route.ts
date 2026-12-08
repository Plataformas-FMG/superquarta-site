import { after, NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { sameSecret } from "@/lib/whatsapp/auth";
import { handleIncoming, parseUpsert } from "@/lib/whatsapp/inbound";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Evolution API → site. URL: /api/whatsapp/webhook?token=EVOLUTION_WEBHOOK_SECRET */
export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") ?? req.headers.get("x-webhook-token");
  if (!sameSecret(token, process.env.EVOLUTION_WEBHOOK_SECRET)) return NextResponse.json({ ok: false }, { status: 401 });

  let payload: { event?: string; data?: unknown } = {};
  try { payload = await req.json(); } catch { return NextResponse.json({ ok: true }); }
  const event = String(payload.event ?? "").toLowerCase().replace(/_/g, ".");

  after(async () => {
    const db = adminClient();
    try {
      if (event === "connection.update") {
        const d = payload.data as { state?: string } | undefined;
        if (d?.state) await db.from("whatsapp_settings").update({ connection_state: d.state, connection_at: new Date().toISOString() }).eq("id", true);
        return;
      }
      if (event === "messages.upsert") {
        const items = Array.isArray(payload.data) ? payload.data : [payload.data];
        for (const raw of items) {
          const msg = parseUpsert(raw);
          if (msg) await handleIncoming(db, msg);
        }
      }
    } catch (err) {
      console.error("[whatsapp webhook]", err);
    }
  });

  return NextResponse.json({ ok: true });
}
