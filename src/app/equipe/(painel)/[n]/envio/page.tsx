import { getStaffEdition, requireStaff } from "@/lib/staff";
import { manualTemplate } from "@/lib/manual-message";
import { ManualSend, type SendRow } from "@/components/staff/manual-send";

export const metadata = { title: "Envio manual" };

type Q = { id: string; invited_by: string | null; access_token: string | null; person: { full_name: string; company: string | null; phone_e164: string | null } | null };

export default async function ManualSendPage({ params }: { params: Promise<{ n: string }> }) {
  const e = await getStaffEdition((await params).n);
  const { supabase } = await requireStaff();
  const [{ data }, template] = await Promise.all([
    supabase.from("rsvps")
      .select("id, invited_by, access_token, person:people(full_name, company, phone_e164)")
      .eq("edition_id", e.id).eq("status", "confirmado").eq("kind", "convidado"),
    manualTemplate(supabase, e),
  ]);
  const rows: SendRow[] = ((data ?? []) as unknown as Q[])
    .filter((r) => r.person && r.access_token)
    .map((r) => ({
      id: r.id, token: r.access_token!, name: r.person!.full_name, company: r.person!.company?.trim() || null,
      invitedBy: r.invited_by, phone: r.person!.phone_e164?.replace(/\D/g, "") || null,
    }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  return <ManualSend editionNumber={e.number} rows={rows} template={template} />;
}
