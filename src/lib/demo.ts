import type { Edition, PublicConfirmed, PublicSponsor } from "@/lib/types";

/** Dados fictícios só para ver o layout em desenvolvimento sem Supabase configurado. */
export const isDemo = () => process.env.NODE_ENV === "development" && !process.env.NEXT_PUBLIC_SUPABASE_URL;

export const demoEdition: Edition = {
  id: "demo-03",
  number: 3,
  slug: "03-verao",
  title: "Edição de Verão",
  tagline: null,
  starts_at: "2026-12-09T14:00:00.000Z",
  ends_at: "2026-12-09T23:00:00.000Z",
  venue_name: "Mansão Mirante da Lagoa",
  address: "Estrada Sertão do Assopro, 1011 — Lagoa da Conceição, Florianópolis/SC",
  access_notes: "O acesso é pela rua lateral. Na chegada, procura a equipe do credenciamento: só entra quem está na lista.",
  maps_query: "Estrada Sertão do Assopro, 1011, Florianópolis, SC",
  schedule: [
    { time: "11h", title: "Credenciamento + Almoço de Negócios", detail: "Almoço da Trattoria Carbone" },
    { time: "13h30", title: "Palestra com Eduardo Koerich", detail: "Visão prática de mercado e negócios para 2027" },
    { time: "Pós-palestra", title: "Dinâmica de networking e conexões", detail: null },
    { time: "Fim da tarde", title: "Sunset na piscina com DJ Anão", detail: "After com vista pra Lagoa" },
  ],
  speaker_name: "Eduardo Koerich",
  speaker_role: null,
  speaker_topic: "Visão prática de mercado e negócios para 2027",
  speaker_photo: null,
  cover_image: "/img/deck-lagoa.jpg",
  contribution_note: "Colabore com quanto quiser, se quiser: o Pix da raça fica na saída.",
  status: "publicada",
  rsvp_open: true,
};

export const demoSponsors: PublicSponsor[] = [
  { id: "s1", name: "Grupo Emanoel", tier: "super", tier_label: "Oferecimento", logo_url: "/img/sponsor-grupo-emanoel.png", url: null, sort: 1 },
  { id: "s2", name: "Trattoria Carbone", tier: "apoio", tier_label: "Gastronomia", logo_url: null, url: null, sort: 2 },
  { id: "s3", name: "Humma Eventos", tier: "apoio", tier_label: "Apoio", logo_url: null, url: null, sort: 3 },
];

const first = ["Ana", "Bruno", "Carla", "Diego", "Elisa", "Fábio", "Gabriela", "Henrique", "Isabela", "João", "Larissa", "Marcos", "Natália", "Otávio", "Paula", "Rafael", "Sofia", "Tiago", "Vanessa", "Wagner"];
const last = ["Silveira", "Andrade", "Koerich", "Machado", "Ramos", "Vieira", "Bittencourt", "Souza", "Pereira", "Duarte"];
const companies = ["Construtora Exemplo", "Agência Modelo", null, "Restaurante da Ilha", "Tech Floripa", "Imobiliária Lagoa", "Escritório Demo"];

export const demoConfirmed: PublicConfirmed[] = Array.from({ length: 34 }, (_, i) => ({
  full_name: `${first[i % first.length]} ${last[(i * 3) % last.length]}`,
  company: companies[i % companies.length],
}));
