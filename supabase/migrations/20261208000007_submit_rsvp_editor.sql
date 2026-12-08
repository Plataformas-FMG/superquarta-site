-- submit_rsvp: quem está logado precisa ser equipe COM permissão de edição (perfil "leitura" não adiciona ninguém).
-- O site público (anon) continua igual.
CREATE OR REPLACE FUNCTION public.submit_rsvp(p_edition_id uuid, p_full_name text, p_phone text, p_instagram text DEFAULT NULL::text, p_company text DEFAULT NULL::text, p_job_title text DEFAULT NULL::text, p_invited_by text DEFAULT NULL::text, p_would_invite text DEFAULT NULL::text, p_consent boolean DEFAULT false, p_source text DEFAULT 'site'::text, p_rate_key text DEFAULT NULL::text, p_created_at timestamp with time zone DEFAULT NULL::timestamp with time zone, p_kind rsvp_kind DEFAULT NULL::rsvp_kind, p_check_in boolean DEFAULT false)
 RETURNS TABLE(rsvp_id uuid, person_id uuid, was_new boolean)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
#variable_conflict use_column
declare
  v_phone  text := public.normalize_phone(p_phone);
  v_name   text := public.normalize_name(p_full_name);
  v_person uuid;
  v_rsvp   uuid;
  v_new    boolean;
  v_open   boolean;
begin
  if auth.role() = 'authenticated' and not public.is_staff_editor() then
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
end $function$;
