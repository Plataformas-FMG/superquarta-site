import "server-only";
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { serverClient } from "@/lib/supabase/server";
import { GUEST_SELECT, type Edition, type GuestRow } from "@/lib/types";

/** Garante usuário logado E na tabela staff. */
export const requireStaff = cache(async () => {
  const supabase = await serverClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect("/equipe/login");
  const [{ data: ok }, { data: ed, error: edErr }] = await Promise.all([supabase.rpc("is_staff"), supabase.rpc("is_staff_editor")]);
  const isStaff = Boolean(ok);
  // perfil "leitura" (staff.role = 'leitura') só visualiza; se a função ainda não existir, todo staff edita
  const canEdit = isStaff && (edErr ? true : Boolean(ed));
  return { supabase, user: data.user, isStaff, canEdit };
});

export const getStaffEdition = cache(async (num: string) => {
  const n = Number(num);
  if (!Number.isInteger(n)) notFound();
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("editions").select("*").eq("number", n).maybeSingle();
  if (!data) notFound();
  return data as Edition;
});

export { GUEST_SELECT };

/** Lista enxuta de edições pro seletor do painel (mais recente primeiro). */
export const getEditionsList = cache(async () => {
  const { supabase } = await requireStaff();
  const { data } = await supabase.from("editions").select("id, number, title, starts_at, status").order("number", { ascending: false });
  return (data ?? []) as { id: string; number: number; title: string; starts_at: string; status: string }[];
});

export async function getGuests(editionId: string): Promise<GuestRow[]> {
  const { supabase } = await requireStaff();
  const { data, error } = await supabase.from("rsvps").select(GUEST_SELECT).eq("edition_id", editionId);
  if (error) throw new Error(error.message);
  return ((data ?? []) as unknown as GuestRow[]).sort((a, b) => a.person.full_name.localeCompare(b.person.full_name, "pt-BR"));
}
