import { getGuests, getStaffEdition } from "@/lib/staff";
import { GuestList } from "@/components/staff/guest-list";

export const metadata = { title: "Convidados" };

export default async function GuestsPage({ params }: { params: Promise<{ n: string }> }) {
  const e = await getStaffEdition((await params).n);
  const guests = await getGuests(e.id);
  return <GuestList editionId={e.id} initial={guests} />;
}
