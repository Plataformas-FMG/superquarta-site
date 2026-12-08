-- =====================================================================
-- Super Quarta — Clube dos confirmados
-- Acesso sem login: cada pessoa tem um link pessoal /c/<access_token>.
-- Rodar no SQL Editor depois de 20261207000001 e 20261207000002.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- Token aleatório de 192 bits em base64url (32 caracteres, sem "=")
create or replace function public.new_access_token()
returns text language sql volatile set search_path = public as $$
  select translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_')
$$;

-- ---------- novas colunas em people ----------
-- O default volátil é avaliado linha a linha: quem já existe ganha um token próprio.
alter table public.people
  add column if not exists access_token     text not null default public.new_access_token(),
  add column if not exists photo_url        text,          -- caminho no bucket "avatars" (privado)
  add column if not exists bio              text check (bio is null or char_length(bio) <= 160),
  add column if not exists share_contact    boolean not null default false, -- opt-in LGPD
  add column if not exists share_contact_at timestamptz;   -- quando o opt-in foi dado

create unique index if not exists people_access_token_idx on public.people (access_token);

-- ---------- Storage: fotos dos membros ----------
-- Bucket privado e sem policies: só o servidor (service_role) lê e grava.
-- As fotos são servidas por URL assinada de curta duração dentro do clube.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars', 'avatars', false, 1048576, array['image/webp'])
on conflict (id) do nothing;

-- ---------- quem é o dono do token ----------
-- Só vale para quem já confirmou (ou esteve presente) em alguma edição.
create or replace function public.club_person(p_token text)
returns uuid language sql stable security definer set search_path = public as $$
  select p.id
  from public.people p
  where char_length(coalesce(p_token, '')) between 24 and 64
    and p.access_token = p_token
    and exists (
      select 1 from public.rsvps r
      where r.person_id = p.id and (r.status = 'confirmado' or r.checked_in_at is not null)
    )
$$;

-- ---------- meu perfil ----------
create or replace function public.club_profile(p_token text)
returns table (
  id uuid, full_name text, company text, job_title text, bio text, photo_url text,
  share_contact boolean, phone_e164 text, instagram text
)
language sql stable security definer set search_path = public as $$
  select p.id, p.full_name, p.company, p.job_title, p.bio, p.photo_url,
         p.share_contact, p.phone_e164, p.instagram
  from public.people p
  where p.id = public.club_person(p_token)
$$;

-- ---------- edições visíveis no clube ----------
create or replace function public.club_editions(p_token text)
returns table (id uuid, number int, slug text, title text, starts_at timestamptz, confirmed bigint, me boolean)
language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := public.club_person(p_token);
begin
  if v_me is null then return; end if;
  return query
    select e.id, e.number, e.slug, e.title, e.starts_at,
           count(r.*) filter (where r.status = 'confirmado'),
           coalesce(bool_or(r.person_id = v_me and r.status = 'confirmado'), false)
    from public.editions e
    left join public.rsvps r on r.edition_id = e.id
    where e.status <> 'rascunho'
    group by e.id
    order by e.starts_at desc;
end $$;

-- ---------- membros confirmados de uma edição ----------
-- Contato (WhatsApp/Instagram) só de quem deu opt-in (share_contact = true).
create or replace function public.club_members(p_token text, p_edition_id uuid)
returns table (
  id uuid, full_name text, company text, job_title text, bio text, photo_url text,
  kind public.rsvp_kind, whatsapp text, instagram text, is_me boolean
)
language plpgsql stable security definer set search_path = public as $$
declare v_me uuid := public.club_person(p_token);
begin
  if v_me is null then return; end if;
  return query
    select p.id, p.full_name, nullif(btrim(p.company), ''), nullif(btrim(p.job_title), ''),
           p.bio, p.photo_url, r.kind,
           case when p.share_contact then p.phone_e164 end,
           case when p.share_contact then p.instagram end,
           p.id = v_me
    from public.rsvps r
    join public.people p on p.id = r.person_id
    join public.editions e on e.id = r.edition_id
    where r.edition_id = p_edition_id
      and r.status = 'confirmado'
      and e.status <> 'rascunho'
    order by (p.photo_url is null), p.full_name;
end $$;

-- ---------- editar o próprio perfil ----------
create or replace function public.club_update_profile(p_token text, p_bio text, p_share_contact boolean)
returns boolean language plpgsql security definer set search_path = public as $$
declare v_me uuid := public.club_person(p_token);
begin
  if v_me is null then return false; end if;
  update public.people set
    bio = nullif(btrim(regexp_replace(left(coalesce(p_bio, ''), 160), '\s+', ' ', 'g')), ''),
    share_contact_at = case
      when coalesce(p_share_contact, false) and not share_contact then now()
      when coalesce(p_share_contact, false) then share_contact_at
      else null end,
    share_contact = coalesce(p_share_contact, false),
    updated_at = now()
  where id = v_me;
  return true;
end $$;

-- Troca a foto. Devolve o caminho antigo (para o servidor apagar do bucket).
create or replace function public.club_set_photo(p_token text, p_path text)
returns table (ok boolean, old_path text)
language plpgsql security definer set search_path = public as $$
declare v_me uuid := public.club_person(p_token); v_old text;
begin
  if v_me is null then return query select false, null::text; return; end if;
  if p_path is not null and p_path !~ ('^' || v_me::text || '/[A-Za-z0-9_-]+\.webp$') then
    raise exception 'invalid_path';
  end if;
  select photo_url into v_old from public.people where id = v_me;
  update public.people set photo_url = p_path, updated_at = now() where id = v_me;
  return query select true, v_old;
end $$;

-- ---------- equipe: gerar novo link (invalida o anterior) ----------
create or replace function public.regenerate_access_token(p_person_id uuid)
returns text language plpgsql security definer set search_path = public as $$
declare v_token text;
begin
  if auth.role() <> 'service_role' and not public.is_staff() then raise exception 'forbidden'; end if;
  update public.people set access_token = public.new_access_token(), updated_at = now()
  where id = p_person_id
  returning access_token into v_token;
  return v_token;
end $$;

-- Só o servidor do site chama as funções do clube (o token é a credencial).
revoke all on function public.new_access_token() from public, anon;
grant execute on function public.new_access_token() to authenticated, service_role;
revoke all on function public.club_person(text) from public, anon, authenticated;
revoke all on function public.club_profile(text) from public, anon, authenticated;
revoke all on function public.club_editions(text) from public, anon, authenticated;
revoke all on function public.club_members(text, uuid) from public, anon, authenticated;
revoke all on function public.club_update_profile(text, text, boolean) from public, anon, authenticated;
revoke all on function public.club_set_photo(text, text) from public, anon, authenticated;
grant execute on function
  public.club_person(text), public.club_profile(text), public.club_editions(text),
  public.club_members(text, uuid), public.club_update_profile(text, text, boolean),
  public.club_set_photo(text, text)
to service_role;
revoke all on function public.regenerate_access_token(uuid) from public, anon;
grant execute on function public.regenerate_access_token(uuid) to authenticated, service_role;

-- ---------- submit_rsvp: agora diz se a pessoa é nova ----------
-- O token nasce com a pessoa (default da coluna) e é garantido aqui também.
-- `person_new` deixa o site mostrar o link do clube só para quem acabou de
-- entrar: confirmar com o WhatsApp de outra pessoa NÃO revela o link dela.
drop function if exists public.submit_rsvp(uuid, text, text, text, text, text, text, text, boolean, text, text, timestamptz, public.rsvp_kind, boolean);

create function public.submit_rsvp(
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
returns table (rsvp_id uuid, person_id uuid, was_new boolean, person_new boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_phone  text := public.normalize_phone(p_phone);
  v_name   text := public.normalize_name(p_full_name);
  v_person uuid;
  v_pnew   boolean;
  v_rsvp   uuid;
  v_new    boolean;
  v_open   boolean;
begin
  if auth.role() = 'authenticated' and not public.is_staff() then
    raise exception 'forbidden';
  end if;

  if length(v_name) < 3 then raise exception 'invalid_name'; end if;
  if v_phone is null then raise exception 'invalid_phone'; end if;
  if not coalesce(p_consent, false) then raise exception 'consent_required'; end if;

  select rsvp_open into v_open from public.editions where id = p_edition_id;
  if v_open is null then raise exception 'edition_not_found'; end if;
  if p_source = 'site' and not v_open then raise exception 'rsvp_closed'; end if;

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
    access_token = coalesce(pe.access_token, public.new_access_token()),
    updated_at = now()
  returning pe.id, (pe.xmax = 0) into v_person, v_pnew;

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

  return query select v_rsvp, v_person, v_new, v_pnew;
end $$;

revoke all on function public.submit_rsvp from public, anon;
grant execute on function public.submit_rsvp to authenticated, service_role;
