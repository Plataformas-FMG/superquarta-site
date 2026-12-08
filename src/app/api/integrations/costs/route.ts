import { timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { adminClient } from "@/lib/supabase/admin";

/**
 * Recebe a aba "Custos" da planilha financeira (Apps Script → POST aqui) e
 * substitui os custos da edição. A planilha é a fonte da verdade do orçamento.
 * Autenticação: header Authorization: Bearer GOOGLE_INTEGRATION_SECRET
 */
function authorized(req: NextRequest) {
  const secret = (process.env.GOOGLE_INTEGRATION_SECRET ?? "").trim();
  const got = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "").trim();
  if (!secret || got.length !== secret.length) return false;
  return timingSafeEqual(Buffer.from(got), Buffer.from(secret));
}

type Row = {
  category?: unknown; item?: unknown; supplier?: unknown; qty?: unknown; unit_price?: unknown;
  total?: unknown; paid?: unknown; status?: unknown; notes?: unknown;
};

const txt = (v: unknown, max = 500) => String(v ?? "").trim().slice(0, max) || null;
/** Aceita número ou texto tipo "R$ 1.234,56". */
const money = (v: unknown): number | null => {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  const s = String(v ?? "").replace(/[^\d,.-]/g, "");
  if (!s) return null;
  const n = Number(s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s);
  return Number.isFinite(n) ? n : null;
};
const STATUS: Record<string, "a_cotar" | "confirmado" | "pago" | "cancelado"> = {
  "a cotar": "a_cotar", cotar: "a_cotar", confirmado: "confirmado", pago: "pago", cancelado: "cancelado",
};
const status = (v: unknown) =>
  STATUS[String(v ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase()] ?? "a_cotar";

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const b = (await req.json().catch(() => ({}))) as { edition_number?: number; rows?: Row[] };
  if (!Array.isArray(b.rows)) return NextResponse.json({ ok: false, error: "rows_missing" }, { status: 400 });
  if (b.rows.length > 500) return NextResponse.json({ ok: false, error: "too_many_rows" }, { status: 400 });

  const db = adminClient();
  const { data: ed } = await db.from("editions").select("id").eq("number", Number(b.edition_number)).maybeSingle();
  if (!ed) return NextResponse.json({ ok: false, error: "edition_not_found" }, { status: 404 });

  const rows = b.rows
    .map((r) => {
      const item = txt(r.item, 200);
      if (!item) return null;
      const total = money(r.total);
      let qty = money(r.qty);
      let unit = money(r.unit_price);
      // a coluna Total da planilha manda quando qtd ou unitário estão vazios
      if (!qty || qty <= 0) qty = 1;
      if (unit == null) unit = total != null ? total / qty : 0;
      return {
        edition_id: ed.id,
        item,
        category: txt(r.category, 80),
        supplier: txt(r.supplier, 200),
        qty,
        unit_price: Math.round(unit * 100) / 100,
        paid_amount: money(r.paid),
        status: status(r.status),
        notes: txt(r.notes, 2000),
      };
    })
    .filter((r): r is NonNullable<typeof r> => r !== null);

  // troca segura: insere os novos primeiro, só então apaga os antigos
  const { data: old } = await db.from("costs").select("id").eq("edition_id", ed.id);
  if (rows.length) {
    const { error } = await db.from("costs").insert(rows);
    if (error) return NextResponse.json({ ok: false, error: error.message }, { status: 422 });
  }
  const oldIds = (old ?? []).map((o) => o.id);
  if (oldIds.length) await db.from("costs").delete().in("id", oldIds);

  return NextResponse.json({ ok: true, items: rows.length });
}
