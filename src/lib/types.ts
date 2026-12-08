export type ScheduleItem = { time: string; title: string; detail?: string | null };

export type Edition = {
  id: string;
  number: number;
  slug: string;
  title: string;
  tagline: string | null;
  starts_at: string;
  ends_at: string | null;
  venue_name: string | null;
  address: string | null;
  access_notes: string | null;
  maps_query: string | null;
  schedule: ScheduleItem[];
  speaker_name: string | null;
  speaker_role: string | null;
  speaker_topic: string | null;
  speaker_photo: string | null;
  cover_image: string | null;
  contribution_note: string | null;
  status: "rascunho" | "publicada" | "encerrada";
  rsvp_open: boolean;
};

export type PublicSponsor = {
  id: string;
  name: string;
  tier: string;
  tier_label: string | null;
  logo_url: string | null;
  url: string | null;
  sort: number;
};

export type PublicConfirmed = { full_name: string; company: string | null };

export type RsvpStatus = "confirmado" | "aguardando" | "nao_vai";
export type RsvpKind = "convidado" | "equipe";

export type GuestRow = {
  id: string;
  status: RsvpStatus;
  kind: RsvpKind;
  invited_by: string | null;
  authorized_by: string | null;
  would_invite: string | null;
  source: string;
  checked_in_at: string | null;
  created_at: string;
  person: {
    id: string;
    full_name: string;
    name_key: string;
    phone_e164: string | null;
    instagram: string | null;
    company: string | null;
    job_title: string | null;
  };
};

export type Cost = {
  id: string;
  edition_id: string;
  item: string;
  category: string | null;
  supplier: string | null;
  qty: number;
  unit_price: number;
  total: number;
  status: "a_cotar" | "confirmado" | "pago" | "cancelado";
  notes: string | null;
  paid_amount: number | null;
};

/** Colunas da lista de convidados (painel). */
export const GUEST_SELECT =
  "id, status, kind, invited_by, authorized_by, would_invite, source, checked_in_at, created_at, person:people(id, full_name, name_key, phone_e164, instagram, company, job_title)";
