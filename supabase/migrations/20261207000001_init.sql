-- =====================================================================
-- Super Quarta — esquema inicial
-- Rodar no Supabase: SQL Editor → colar e executar (ou `supabase db push`)
-- =====================================================================

create extension if not exists unaccent with schema extensions;

-- ---------- enums ----------
create type public.edition_status as enum ('rascunho', 'publicada', 'encerrada');
create type public.rsvp_status    as enum ('confirmado', 'aguardando', 'nao_vai');
create type public.rsvp_kind      as enum ('convidado', 'equipe');
create type public.cost_status    as enum ('a_cotar', 'confirmado', 'pago', 'cancelado');

-- ---------- helpers de normalização ----------
-- Telefone → E.164 brasileiro (+55DDNNNNNNNNN). Retorna null se inválido.
create or replace function public.normalize_phone(p text)
returns text language plpgsql immutable as $$
declare d text;
begin
  if p is null then return null; end if;
  d := regexp_replace(p, '\D', '', 'g');
  d := regexp_replace(d, '^0+', '');
  if length(d) in (10, 11) then d := '55' || d; end if;
  if d !~ '^55\d{10,11}$' then return null; end if;
  return '+' || d;
end $$;

-- Nome → "Maria da Silva" (espaços limpos, preposições minúsculas)
create or replace function public.normalize_name(p text)
returns text language sql immutable as $$
  select regexp_replace(regexp_replace(regexp_replace(
         regexp_replace(regexp_replace(regexp_replace(
           initcap(lower(btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g')))),
         '\mDa\M', 'da', 'g'), '\mDe\M', 'de', 'g'), '\mDo\M', 'do', 'g'),
         '\mDas\M', 'das', 'g'), '\mDos\M', 'dos', 'g'), '\mE\M', 'e', 'g')
$$;

-- Chave de busca: minúsculo e sem acento
create or replace function public.search_key(p text)
returns text language sql immutable as $$
  select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(p, '')))
$$;

-- Instagram → "handle" sem @, sem URL
create or replace function public.normalize_instagram(p text)
returns text language sql immutable as $$
  select nullif(
    lower(regexp_replace(
      regexp_replace(
        regexp_replace(btrim(coalesce(p, '')), '^https?://(www\.)?instagram\.com/', '', 'i'),
        '[/?].*$', ''),
      '^@+|\s+', '', 'g')),
    '')
$$;

-- ---------- tabelas ----------
create table public.editions (
  id            uuid primary key default gen_random_uuid(),
  number        int  not null unique,
  slug          text not null unique,
  title         text not null,                 -- "Edição de Verão"
  tagline       text,
  starts_at     timestamptz not null,
  ends_at       timestamptz,
  venue_name    text,
  address       text,
  access_notes  text,
  maps_query    text,                          -- texto usado no Google Maps
  schedule      jsonb not null default '[]',   -- [{time, title, detail}]
  speaker_name  text,
  speaker_role  text,
  speaker_topic text,
  speaker_photo text,
  cover_image   text,
  contribution_note text,
  status        public.edition_status not null default 'rascunho',
  rsvp_open     boolean not null default true,
  created_at    timestamptz not null default now()
);

create table public.people (
  id          uuid primary key default gen_random_uuid(),
  full_name   text not null,
  name_key    text generated always as (public.search_key(full_name)) stored,
  phone_e164  text unique,                     -- chave anti-duplicata
  instagram   text,
  company     text,
  job_title   text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index people_name_key_idx on public.people (name_key);

create table public.rsvps (
  id            uuid primary key default gen_random_uuid(),
  edition_id    uuid not null references public.editions(id) on delete cascade,
  person_id     uuid not null references public.people(id) on delete cascade,
  status        public.rsvp_status not null default 'confirmado',
  kind          public.rsvp_kind   not null default 'convidado',
  invited_by    text,
  would_invite  text,
  consent_at    timestamptz,
  source        text not null default 'site',  -- site | google_form | import | portaria | manual
  checked_in_at timestamptz,
  checked_in_by uuid references auth.users(id) on delete set null,
  notes         text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (edition_id, person_id)
);
create index rsvps_edition_idx on public.rsvps (edition_id, status);

create table public.sponsors (
  id          uuid primary key default gen_random_uuid(),
  edition_id  uuid not null references public.editions(id) on delete cascade,
  name        text not null,
  tier        text not null default 'apoio',   -- super | apoio | gastronomia ...
  tier_label  text,                            -- rótulo exibido ("Oferecimento")
  logo_url    text,
  url         text,
  sort        int  not null default 0,
  amount      numeric(12,2),                   -- valor da cota: SÓ equipe
  created_at  timestamptz not null default now()
);

create table public.costs (
  id          uuid primary key default gen_random_uuid(),
  edition_id  uuid not null references public.editions(id) on delete cascade,
  item        text not null,
  category    text,
  supplier    text,
  qty         numeric(12,2) not null default 1,
  unit_price  numeric(12,2) not null default 0,
  total       numeric(12,2) generated always as (qty * unit_price) stored,
  status      public.cost_status not null default 'a_cotar',
  notes       text,
  created_at  timestamptz not null default now()
);

create table public.staff (
  email      text primary key,
  name       text,
  role       text not null default 'equipe',
  created_at timestamptz not null default now()
);

create table public.rate_limits (
  key        text not null,
  created_at timestamptz not null default now()
);
create index rate_limits_key_idx on public.rate_limits (key, created_at);

-- ---------- quem é equipe ----------
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.staff
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  )
$$;

-- ---------- RLS ----------
alter table public.editions    enable row level security;
alter table public.people      enable row level security;
alter table public.rsvps       enable row level security;
alter table public.sponsors    enable row level security;
alter table public.costs       enable row level security;
alter table public.staff       enable row level security;
alter table public.rate_limits enable row level security;

-- público: só edições publicadas/encerradas
create policy "editions_public_read" on public.editions
  for select using (status <> 'rascunho' or public.is_staff());
create policy "editions_staff_write" on public.editions
  for all using (public.is_staff()) with check (public.is_staff());

-- todo o resto: só equipe
create policy "people_staff"   on public.people   for all using (public.is_staff()) with check (public.is_staff());
create policy "rsvps_staff"    on public.rsvps    for all using (public.is_staff()) with check (public.is_staff());
create policy "sponsors_staff" on public.sponsors for all using (public.is_staff()) with check (public.is_staff());
create policy "costs_staff"    on public.costs    for all using (public.is_staff()) with check (public.is_staff());
create policy "staff_read_self" on public.staff   for select using (public.is_staff());
-- rate_limits: sem policy (só a função security definer mexe)

-- ---------- views públicas (sem dados de contato) ----------
create view public.public_confirmed as
  select r.edition_id, p.full_name, nullif(btrim(p.company), '') as company, r.created_at
  from public.rsvps r
  join public.people p on p.id = r.person_id
  join public.editions e on e.id = r.edition_id
  where r.status = 'confirmado' and r.kind = 'convidado' and e.status <> 'rascunho';

create view public.public_sponsors as
  select s.id, s.edition_id, s.name, s.tier, s.tier_label, s.logo_url, s.url, s.sort
  from public.sponsors s
  join public.editions e on e.id = s.edition_id
  where e.status <> 'rascunho';

revoke all on public.public_confirmed, public.public_sponsors from anon, authenticated;
grant select on public.public_confirmed, public.public_sponsors to anon, authenticated;

-- ---------- views da equipe (respeitam RLS) ----------
create view public.edition_stats with (security_invoker = true) as
  select e.id as edition_id, e.number, e.title, e.starts_at,
    count(r.*) filter (where r.status = 'confirmado')                         as confirmados,
    count(r.*) filter (where r.status = 'aguardando')                         as aguardando,
    count(r.*) filter (where r.status = 'nao_vai')                            as nao_vai,
    count(r.*) filter (where r.checked_in_at is not null)                     as presentes,
    count(r.*) filter (where r.kind = 'equipe')                               as equipe,
    case when count(r.*) filter (where r.status = 'confirmado') = 0 then null
         else round(100.0 * count(r.*) filter (where r.checked_in_at is not null)
                    / count(r.*) filter (where r.status = 'confirmado'), 1) end as taxa_comparecimento
  from public.editions e
  left join public.rsvps r on r.edition_id = e.id
  group by e.id;

create view public.recurring_people with (security_invoker = true) as
  select p.id as person_id, p.full_name, p.company,
    count(r.*) filter (where r.status = 'confirmado' or r.checked_in_at is not null) as edicoes_confirmadas,
    count(r.*) filter (where r.checked_in_at is not null)                            as edicoes_presente,
    max(e.number) as ultima_edicao
  from public.people p
  join public.rsvps r on r.person_id = p.id
  join public.editions e on e.id = r.edition_id
  group by p.id
  having count(r.*) >= 2;

revoke all on public.edition_stats, public.recurring_people from anon;
grant select on public.edition_stats, public.recurring_people to authenticated;

-- ---------- confirmação de presença (única porta de escrita) ----------
-- Chamada pelo servidor do site (service_role), pelo webhook do Google Forms,
-- pelo script de importação e pela equipe logada (adicionar na portaria).
create or replace function public.submit_rsvp(
  p_edition_id   uuid,
  p_full_name    text,
  p_phone        text,
  p_instagram    text default null,
  p_company      text default null,
  p_job_title    text default null,
  p_invited_by   text default null,
  p_would_invite text default null,
  p_consent      boolean default false,
  p_source       text default 'site',
  p_rate_key     text default null,
  p_created_at   timestamptz default null,
  p_kind         public.rsvp_kind default null,
  p_check_in     boolean default false
)
returns table (rsvp_id uuid, person_id uuid, was_new boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_phone  text := public.normalize_phone(p_phone);
  v_name   text := public.normalize_name(p_full_name);
  v_person uuid;
  v_rsvp   uuid;
  v_new    boolean;
  v_open   boolean;
begin
  -- equipe logada pode chamar; outros usuários autenticados não
  if auth.role() = 'authenticated' and not public.is_staff() then
    raise exception 'forbidden';
  end if;

  if length(v_name) < 3 then raise exception 'invalid_name'; end if;
  if v_phone is null then raise exception 'invalid_phone'; end if;
  if not coalesce(p_consent, false) then raise exception 'consent_required'; end if;

  select rsvp_open into v_open from public.editions where id = p_edition_id;
  if v_open is null then raise exception 'edition_not_found'; end if;
  if p_source = 'site' and not v_open then raise exception 'rsvp_closed'; end if;

  -- anti-spam: máx. 5 envios por chave (IP) a cada 10 min
  if p_rate_key is not null then
    delete from public.rate_limits where created_at < now() - interval '1 day';
    if (select count(*) from public.rate_limits
        where key = p_rate_key and created_at > now() - interval '10 minutes') >= 5 then
      raise exception 'rate_limited';
    end if;
    insert into public.rate_limits (key) values (p_rate_key);
  end if;

  insert into public.people as pe (full_name, phone_e164, instagram, company, job_title, created_at)
  values (v_name, v_phone, public.normalize_instagram(p_instagram),
          nullif(btrim(p_company), ''), nullif(btrim(p_job_title), ''),
          coalesce(p_created_at, now()))
  on conflict (phone_e164) do update set
    full_name = excluded.full_name,
    instagram = coalesce(excluded.instagram, pe.instagram),
    company   = coalesce(excluded.company, pe.company),
    job_title = coalesce(excluded.job_title, pe.job_title),
    updated_at = now()
  returning pe.id into v_person;

  insert into public.rsvps as r (edition_id, person_id, status, kind, invited_by, would_invite,
                                 consent_at, source, created_at, checked_in_at)
  values (p_edition_id, v_person, 'confirmado', coalesce(p_kind, 'convidado'),
          nullif(btrim(p_invited_by), ''), nullif(btrim(p_would_invite), ''),
          coalesce(p_created_at, now()), p_source, coalesce(p_created_at, now()),
          case when p_check_in then now() end)
  on conflict on constraint rsvps_edition_id_person_id_key do update set
    status       = 'confirmado',
    kind         = coalesce(p_kind, r.kind),
    invited_by   = coalesce(excluded.invited_by, r.invited_by),
    would_invite = coalesce(excluded.would_invite, r.would_invite),
    consent_at   = excluded.consent_at,
    checked_in_at = coalesce(r.checked_in_at, excluded.checked_in_at),
    updated_at   = now()
  returning r.id, (r.xmax = 0) into v_rsvp, v_new;

  return query select v_rsvp, v_person, v_new;
end $$;

revoke all on function public.submit_rsvp from public, anon;
grant execute on function public.submit_rsvp to authenticated, service_role;

-- is_staff é usada dentro das policies (inclusive para o visitante anônimo, onde retorna false)
grant execute on function public.is_staff to anon, authenticated, service_role;

-- ---------- permissões explícitas (o RLS continua decidindo as linhas) ----------
grant usage on schema public to anon, authenticated, service_role;
grant select on public.editions to anon;
grant select, insert, update, delete on
  public.editions, public.people, public.rsvps, public.sponsors, public.costs to authenticated;
grant select on public.staff to authenticated;
grant all on all tables in schema public to service_role;
revoke all on public.people, public.rsvps, public.sponsors, public.costs, public.staff, public.rate_limits from anon;

-- ---------- updated_at ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
create trigger rsvps_touch before update on public.rsvps
  for each row execute function public.touch_updated_at();

-- ---------- realtime (contador ao vivo da portaria) ----------
alter publication supabase_realtime add table public.rsvps;
