import "server-only";
import { publicClient } from "@/lib/supabase/public";
import type { Edition, PublicConfirmed, PublicSponsor } from "@/lib/types";
import { demoConfirmed, demoEdition, demoSponsors, isDemo } from "@/lib/demo";

const hasEnv = () => Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

/** Próxima edição (ou a mais recente, se nenhuma futura estiver publicada). */
export async function getCurrentEdition(): Promise<Edition | null> {
  if (isDemo()) return demoEdition;
  if (!hasEnv()) return null;
  const db = publicClient();
  const cutoff = new Date(Date.now() - 18 * 3600_000).toISOString();
  const { data: next } = await db
    .from("editions").select("*").eq("status", "publicada").gte("starts_at", cutoff)
    .order("starts_at", { ascending: true }).limit(1).maybeSingle();
  if (next) return next as Edition;
  const { data: last } = await db
    .from("editions").select("*").neq("status", "rascunho")
    .order("starts_at", { ascending: false }).limit(1).maybeSingle();
  return (last as Edition) ?? null;
}

export async function getEditionBySlug(slug: string): Promise<Edition | null> {
  if (isDemo()) return slug === demoEdition.slug ? demoEdition : null;
  if (!hasEnv()) return null;
  const { data } = await publicClient().from("editions").select("*").eq("slug", slug).maybeSingle();
  return (data as Edition) ?? null;
}

export async function listEditions(): Promise<Edition[]> {
  if (isDemo()) return [demoEdition];
  if (!hasEnv()) return [];
  const { data } = await publicClient().from("editions").select("*").neq("status", "rascunho").order("starts_at", { ascending: false });
  return (data as Edition[]) ?? [];
}

export async function getSponsors(editionId: string): Promise<PublicSponsor[]> {
  if (isDemo()) return demoSponsors;
  const { data } = await publicClient().from("public_sponsors").select("*").eq("edition_id", editionId).order("sort");
  return (data as PublicSponsor[]) ?? [];
}

export async function getConfirmed(editionId: string): Promise<PublicConfirmed[]> {
  if (isDemo()) return demoConfirmed;
  const { data } = await publicClient()
    .from("public_confirmed").select("full_name, company").eq("edition_id", editionId)
    .order("created_at", { ascending: true }).limit(2000);
  return (data as PublicConfirmed[]) ?? [];
}
