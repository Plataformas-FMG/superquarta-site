-- Edição #03 — Edição de Verão (09/12/2026)
insert into public.editions (
  number, slug, title, tagline, starts_at, ends_at,
  venue_name, address, access_notes, maps_query,
  schedule, speaker_name, speaker_role, speaker_topic,
  cover_image, contribution_note, status, rsvp_open
) values (
  3, '03-verao', 'Edição de Verão',
  'Encontro de negócios, networking e conexões entre empresários e lideranças da Grande Florianópolis.',
  '2026-12-09 11:00:00-03', '2026-12-09 20:00:00-03',
  'Mansão Mirante da Lagoa',
  'Estrada Sertão do Assopro, 1011 — Lagoa da Conceição, Florianópolis/SC',
  'O acesso é pela rua lateral. Na chegada, procura a equipe do credenciamento: só entra quem está na lista.',
  'Estrada Sertão do Assopro, 1011, Florianópolis, SC',
  '[
    {"time": "11h", "title": "Credenciamento + Almoço de Negócios", "detail": "Almoço da Trattoria Carbone"},
    {"time": "13h30", "title": "Palestra com Eduardo Koerich", "detail": "Visão prática de mercado e negócios para 2027"},
    {"time": "Pós-palestra", "title": "Dinâmica de networking e conexões", "detail": null},
    {"time": "Fim da tarde", "title": "Sunset na piscina com DJ Anão", "detail": "After com vista pra Lagoa"}
  ]'::jsonb,
  'Eduardo Koerich', null, 'Visão prática de mercado e negócios para 2027',
  '/img/deck-lagoa.jpg',
  'Colabore com quanto quiser, se quiser: o Pix da raça fica na saída.',
  'publicada', true
);

insert into public.sponsors (edition_id, name, tier, tier_label, logo_url, sort)
select id, 'Grupo Emanoel', 'super', 'Oferecimento', '/img/sponsor-grupo-emanoel.png', 1 from public.editions where number = 3
union all
select id, 'Trattoria Carbone', 'apoio', 'Gastronomia', null, 2 from public.editions where number = 3
union all
select id, 'Humma Eventos', 'apoio', 'Apoio', null, 3 from public.editions where number = 3;

-- Equipe autorizada: troque/adicione os e-mails antes de rodar
-- insert into public.staff (email, name) values ('voce@exemplo.com', 'Seu nome');
