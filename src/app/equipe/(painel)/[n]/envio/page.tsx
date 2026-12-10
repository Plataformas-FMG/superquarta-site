import { getStaffEdition, requireStaff } from "@/lib/staff";
import { manualKit } from "@/lib/manual-message";
import { ManualSend, type SendRow } from "@/components/staff/manual-send";

export const metadata = { title: "Envio manual" };

type Q = {
  id: string; status: string; invited_by: string | null; access_token: string | null; checked_in_at: string | null;
  person: { full_name: string; company: string | null; phone_e164: string | null } | null;
};

export default async function ManualSendPage({ params }: { params: Promise<{ n: string }> }) {
  const e = await getStaffEdition((await params).n);
  const { supabase } = await requireStaff();
  const [{ data }, kit] = await Promise.all([
    supabase.from("rsvps")
      .select("id, status, invited_by, access_token, checked_in_at, person:people(full_name, company, phone_e164)")
      .eq("edition_id", e.id).eq("kind", "convidado")
      .or("status.eq.confirmado,checked_in_at.not.is.null"),
    manualKit(supabase, e),
  ]);
  const rows: SendRow[] = ((data ?? []) as unknown as Q[])
    .filter((r) => r.person && r.access_token)
    .map((r) => ({
      id: r.id, token: r.access_token!, name: r.person!.full_name, company: r.person!.company?.trim() || null,
      invitedBy: r.invited_by, phone: r.person!.phone_e164?.replace(/\D/g, "") || null,
      confirmed: r.status === "confirmado", present: Boolean(r.checked_in_at),
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return <ManualSend editionNumber={e.number} rows={rows} kit={kit} />;
}
