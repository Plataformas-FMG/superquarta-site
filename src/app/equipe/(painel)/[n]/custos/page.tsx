import { getStaffEdition, requireStaff } from "@/lib/staff";
import { CostsBoard } from "@/components/staff/costs-board";
import type { Cost } from "@/lib/types";

export const metadata = { title: "Custos" };

export default async function CostsPage({ params }: { params: Promise<{ n: string }> }) {
  const e = await getStaffEdition((await params).n);
  const { supabase, canEdit } = await requireStaff();
  const [{ data: costs }, { data: sponsors }] = await Promise.all([
    supabase.from("costs").select("*").eq("edition_id", e.id).order("created_at"),
    supabase.from("sponsors").select("id, name, tier_label, amount").eq("edition_id", e.id).order("sort"),
  ]);
  return <CostsBoard editionId={e.id} initialCosts={(costs ?? []) as Cost[]} initialSponsors={sponsors ?? []} canEdit={canEdit} />;
}
