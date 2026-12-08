import { getGuests, getStaffEdition, requireStaff } from "@/lib/staff";
import { GuestList } from "@/components/staff/guest-list";
import { manualTemplate } from "@/lib/manual-message";

export const metadata = { title: "Convidados" };

export default async function GuestsPage({ params }: { params: Promise<{ n: string }> }) {
  const e = await getStaffEdition((await params).n);
  const guests = await getGuests(e.id);
  // link pessoal (/c/<código>) de cada inscrição; se a coluna ainda não existir, segue sem link
  const { supabase, canEdit } = await requireStaff();
  const template = await manualTemplate(supabase, e);
  const { data: tk } = await supabase.from("rsvps").select("id, access_token").eq("edition_id", e.id);
  const links: Record<string, string> = {};
  for (const t of (tk ?? []) as { id: string; access_token: string | null }[]) if (t.access_token) links[t.id] = t.access_token;
  return <GuestList editionId={e.id} initial={guests} links={links} template={template} canEdit={canEdit} />;
}
