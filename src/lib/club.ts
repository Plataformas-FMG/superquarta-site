import "server-only";
import { cookies } from "next/headers";
import { adminClient } from "@/lib/supabase/admin";
import { isDemo } from "@/lib/demo";
import { siteUrl } from "@/lib/format";

/** Cookie httpOnly com o token pessoal do clube. */
export const CLUB_COOKIE = "sq_clube";
export const CLUB_COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
  maxAge: 60 * 60 * 24 * 400, // limite dos navegadores
};

export const AVATAR_BUCKET = "avatars";
const TOKEN_RE = /^[A-Za-z0-9_-]{24,64}$/;
export const isTokenShape = (t: string | undefined | null): t is string => !!t && TOKEN_RE.test(t);

export const clubLink = (token: string) => `${siteUrl()}/c/${token}`;

export type ClubProfile = {
  id: string;
  full_name: string;
  company: string | null;
  job_title: string | null;
  bio: string | null;
  photo_url: string | null;
  share_contact: boolean;
  phone_e164: string | null;
  instagram: string | null;
};

export type ClubEdition = {
  id: string;
  number: number;
  slug: string;
  title: string;
  starts_at: string;
  confirmed: number;
  me: boolean;
};

export type ClubMember = {
  id: string;
  full_name: string;
  company: string | null;
  job_title: string | null;
  bio: string | null;
  photo: string | null; // URL assinada, pronta para exibir
  kind: "convidado" | "equipe";
  whatsapp: string | null; // só de quem liberou o contato
  instagram: string | null;
  is_me: boolean;
};

// ---------- modo demonstração (sem Supabase, só em dev) ----------
const DEMO_TOKEN = "demo-demo-demo-demo-demo-demo";
const demoProfile: ClubProfile = {
  id: "demo-me", full_name: "Visitante Demo", company: "Empresa Demo", job_title: "Sócia",
  bio: "Gosto de conhecer gente boa de negócio.", photo_url: null, share_contact: false,
  phone_e164: "+5548999990000", instagram: "superquarta",
};
const demoEditions: ClubEdition[] = [
  { id: "demo-03", number: 3, slug: "03-verao", title: "Edição de Verão", starts_at: "2026-12-09T14:00:00.000Z", confirmed: 34, me: true },
  { id: "demo-02", number: 2, slug: "02", title: "Edição de Primavera", starts_at: "2026-11-11T14:00:00.000Z", confirmed: 21, me: false },
];
const demoMembers = (): ClubMember[] => {
  const names = ["Ana Silveira", "Bruno Andrade", "Carla Koerich", "Diego Machado", "Elisa Ramos", "Fábio Vieira", "Gabriela Souza", "Henrique Duarte"];
  return [
    { ...demoProfile, photo: null, kind: "convidado", whatsapp: null, instagram: null, is_me: true },
    ...names.map((n, i) => ({
      id: `demo-${i}`, full_name: n, company: i % 3 ? "Tech Floripa" : null, job_title: i % 2 ? "Fundadora" : "Diretor comercial",
      bio: i % 2 ? "Crio produtos digitais pra quem vende na Ilha." : null, photo: null,
      kind: (i === 7 ? "equipe" : "convidado") as ClubMember["kind"],
      whatsapp: i % 2 ? "+5548999990001" : null, instagram: i % 3 === 0 ? "floripamilgrau" : null, is_me: false,
    })),
  ];
};

// ---------- leitura ----------
export async function getClubToken(): Promise<string | null> {
  const t = (await cookies()).get(CLUB_COOKIE)?.value;
  return isTokenShape(t) ? t : null;
}

/** Perfil do dono do token, ou null se o token não vale. */
export async function getClubProfile(token: string | null): Promise<ClubProfile | null> {
  if (!isTokenShape(token)) return null;
  if (isDemo()) return token === DEMO_TOKEN ? demoProfile : null;
  const { data, error } = await adminClient().rpc("club_profile", { p_token: token });
  if (error) {
    console.error("[clube] perfil:", error.message);
    return null;
  }
  return ((data as ClubProfile[] | null) ?? [])[0] ?? null;
}

export async function getClubEditions(token: string): Promise<ClubEdition[]> {
  if (isDemo()) return demoEditions;
  const { data, error } = await adminClient().rpc("club_editions", { p_token: token });
  if (error) console.error("[clube] edições:", error.message);
  return ((data as ClubEdition[] | null) ?? []).map((e) => ({ ...e, confirmed: Number(e.confirmed) }));
}

export async function getClubMembers(token: string, editionId: string): Promise<ClubMember[]> {
  if (isDemo()) return demoMembers();
  const db = adminClient();
  const { data, error } = await db.rpc("club_members", { p_token: token, p_edition_id: editionId });
  if (error) console.error("[clube] membros:", error.message);
  type Row = Omit<ClubMember, "photo"> & { photo_url: string | null };
  const rows = (data as Row[] | null) ?? [];
  const paths = rows.map((r) => r.photo_url).filter((p): p is string => !!p);
  const signed = await signPhotos(paths);
  return rows.map(({ photo_url, ...r }) => ({ ...r, photo: photo_url ? signed.get(photo_url) ?? null : null }));
}

/** URLs assinadas (1 h) para fotos do bucket privado. */
export async function signPhotos(paths: string[]): Promise<Map<string, string>> {
  const out = new Map<string, string>();
  if (!paths.length || isDemo()) return out;
  const { data, error } = await adminClient().storage.from(AVATAR_BUCKET).createSignedUrls(paths, 3600);
  if (error) console.error("[clube] fotos:", error.message);
  for (const s of data ?? []) if (s.path && s.signedUrl) out.set(s.path, s.signedUrl);
  return out;
}

/** Escolhe a edição do clube: a pedida (?e=n), senão a próxima, senão a mais recente. */
export function pickEdition(editions: ClubEdition[], requested?: string): ClubEdition | null {
  if (!editions.length) return null;
  const n = Number(requested);
  const byNumber = Number.isInteger(n) ? editions.find((e) => e.number === n) : undefined;
  if (byNumber) return byNumber;
  const cutoff = Date.now() - 18 * 3600_000;
  const upcoming = editions
    .filter((e) => new Date(e.starts_at).getTime() >= cutoff)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at))[0];
  return upcoming ?? editions[0];
}

export const demoClubToken = () => (isDemo() ? DEMO_TOKEN : null);
