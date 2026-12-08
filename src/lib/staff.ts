import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import type { Edition, GuestRow } from "@/lib/types";

/** Garante usuário logado E na tabela staff. */
export const requireStaff = cache(async () => {
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/equipe/login");
  const { data: ok } = await supabase.rpc("is_staff");
  return { supabase, user: data.user, isStaff: Boolean(ok) };
});

export const getStaffEdition = cache(async (num: string) => {
  const n = Number(num);
  if (!Number.isInteger(n)) notFound();
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("editions").select("*").eq("number", n).maybeSingle();
  if (!data) notFound();
  return data as Edition;
});

export const GUEST_SELECT =
  "id, status, kind, invited_by, would_invite, source, checked_in_at, created_at, person:people(id, full_name, name_key, phone_e164, instagram, company, job_title)";

export async function getGuests(editionId: string): Promise<GuestRow[]> {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.from("rsvps").select(GUEST_SELECT).eq("edition_id", editionId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as GuestRow[]).sort((a, b) => a.person.full_name.localeCompare(b.person.full_name, "pt-BR"));
}
