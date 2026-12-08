import { NextResponse, type NextRequest } from "next/server";
import { serverClient } from "@/lib/supabase/server";
import { GUEST_SELECT } from "@/lib/staff";
import { filterGuests, toCsv, type ExportScope } from "@/lib/export";
import type { GuestRow } from "@/lib/types";

export async function GET(req: NextRequest, { params }: { params: Promise<{ n: string }> }) {
  const supabase = await serverClient();
  const { data: u } = await supabase.auth.getUser();
  const { data: ok } = await supabase.rpc("is_staff");
  if (!u.user || !ok) return new NextResponse("Sem acesso", { status: 403 });

  const n = Number((await params).n);
  const { data: e } = await supabase.from("editions").select("id, number").eq("number", n).maybeSingle();
  if (!e) return new NextResponse("Edição não encontrada", { status: 404 });

  const { data } = await supabase.from("rsvps").select(GUEST_SELECT).eq("edition_id", e.id);
  const sp = req.nextUrl.searchParams;
  const scopeParam = sp.get("lista");
  const scope: ExportScope = scopeParam === "presentes" || scopeParam === "todos" ? scopeParam : "confirmados";
  const rows = filterGuests(
    ((data ?? []) as unknown as GuestRow[]).sort((a, b) => a.person.full_name.localeCompare(b.person.full_name, "pt-BR")),
    scope,
    sp.get("equipe") === "1",
  );

  return new NextResponse(toCsv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="super-quarta-${String(n).padStart(2, "0")}-${scope}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
