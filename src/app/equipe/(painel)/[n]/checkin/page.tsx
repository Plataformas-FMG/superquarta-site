import { getGuests, getStaffEdition, requireStaff } from "@/lib/staff";
import { CheckinBoard } from "@/components/staff/checkin-board";

export const metadata = { title: "Check-in" };

export default async function CheckinPage({ params }: { params: Promise<{ n: string }> }) {
  const e = await getStaffEdition((await params).n);
  const [guests, { canEdit }] = await Promise.all([getGuests(e.id), requireStaff()]);
  return <CheckinBoard editionId={e.id} initial={guests} canEdit={canEdit} />;
}
