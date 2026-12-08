-- =====================================================================
-- Super Quarta — WhatsApp (mensagens automáticas + bot)
-- Tudo nasce DESLIGADO e em modo teste. Leitura/escrita: só equipe (is_staff);
-- o servidor do site usa a service role.
-- =====================================================================

-- rsvps.source é texto livre; passa a aceitar também 'whatsapp'
comment on column public.rsvps.source is 'site | google_form | import | portaria | manual | whatsapp';

-- ---------- tipos ----------
create type public.wa_template_kind as enum ('confirmacao', 'lembrete_2d', 'vespera', 'dia_evento', 'pos_evento', 'pos_ausente');
create type public.wa_outbox_status as enum ('pendente', 'enviado', 'erro', 'pulado');
create type public.wa_request_status as enum ('aberto', 'aprovado', 'recusado');
create type public.wa_conversation_kind as enum ('privado', 'grupo');
create type public.wa_role as enum ('user', 'assistant');

-- ---------- configuração (linha única) ----------
create table public.whatsapp_settings (
  id                  boolean primary key default true check (id),
  enabled             boolean not null default false,   -- liga/desliga geral dos envios
  test_mode           boolean not null default true,    -- só envia para whatsapp_team
  admin_phone         text not null default '5548920004179',
  official_group_jid  text,
  team_group_jid      text,
  bot_enabled_private boolean not null default false,
  bot_enabled_group   boolean not null default false,
  bot_paused          boolean not null default false,   -- comando "pausar bot"
  max_per_minute      int not null default 6 check (max_per_minute between 1 and 30),
  connection_state    text,                             -- último CONNECTION_UPDATE (open/close/connecting)
  connection_at       timestamptz,
  updated_at          timestamptz not null default now()
);
insert into public.whatsapp_settings (id) values (true);

-- ---------- equipe para o bot ----------
create table public.whatsapp_team (
  phone_e164 text primary key check (phone_e164 ~ '^55\d{10,11}$'),  -- só dígitos
  name       text not null,
  created_at timestamptz not null default now()
);
insert into public.whatsapp_team (phone_e164, name) values ('5548920004179', 'Calvin');

-- ---------- textos por edição ----------
create table public.whatsapp_templates (
  id         uuid primary key default gen_random_uuid(),
  edition_id uuid not null references public.editions(id) on delete cascade,
  kind       public.wa_template_kind not null,
  body       text not null,
  send_at    timestamptz,                     -- null na confirmação (sai na hora)
  active     boolean not null default false,
  queued_at  timestamptz,                     -- quando o cron gerou a fila deste template
  updated_at timestamptz not null default now(),
  unique (edition_id, kind)
);

-- ---------- fila de envio ----------
create table public.whatsapp_outbox (
  id            uuid primary key default gen_random_uuid(),
  edition_id    uuid references public.editions(id) on delete cascade,
  rsvp_id       uuid references public.rsvps(id) on delete cascade,
  to_phone      text not null,
  kind          text not null,                -- tipo do template, 'teste', 'bot', 'admin'
  body          text,                         -- null = montar do template na hora do envio
  status        public.wa_outbox_status not null default 'pendente',
  attempts      int not null default 0,
  error         text,
  scheduled_for timestamptz not null default now(),
  sent_at       timestamptz,
  created_at    timestamptz not null default now(),
  unique (rsvp_id, kind)                      -- nunca a mesma mensagem duas vezes pra mesma pessoa
);
create index whatsapp_outbox_queue_idx on public.whatsapp_outbox (status, scheduled_for);

-- ---------- descadastro ----------
create table public.whatsapp_opt_out (
  phone_e164 text primary key,
  created_at timestamptz not null default now()
);

-- ---------- conversas do bot ----------
create table public.whatsapp_conversations (
  id         uuid primary key default gen_random_uuid(),
  jid        text not null unique,
  kind       public.wa_conversation_kind not null,
  person_id  uuid references public.people(id) on delete set null,
  tokens_in  bigint not null default 0,
  tokens_out bigint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.whatsapp_messages (
  id                   uuid primary key default gen_random_uuid(),
  conversation_id      uuid not null references public.whatsapp_conversations(id) on delete cascade,
  role                 public.wa_role not null,
  author_phone         text,
  author_name          text,
  text                 text not null,
  evolution_message_id text unique,          -- dedupe do webhook
  created_at           timestamptz not null default now()
);
create index whatsapp_messages_conv_idx on public.whatsapp_messages (conversation_id, created_at desc);

-- ---------- pedidos de inclusão feitos pelo bot ----------
create table public.whatsapp_requests (
  id         text primary key,                -- código curto legível (ex.: K7M2Q)
  person_id  uuid not null references public.people(id) on delete cascade,
  edition_id uuid not null references public.editions(id) on delete cascade,
  rsvp_id    uuid references public.rsvps(id) on delete set null,
  data       jsonb not null default '{}',
  status     public.wa_request_status not null default 'aberto',
  decided_by text,
  decided_at timestamptz,
  created_at timestamptz not null default now()
);

-- ---------- RLS: só equipe ----------
do $$
declare t text;
begin
  foreach t in array array['whatsapp_settings','whatsapp_team','whatsapp_templates','whatsapp_outbox',
                           'whatsapp_opt_out','whatsapp_conversations','whatsapp_messages','whatsapp_requests']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all using (public.is_staff()) with check (public.is_staff())', t || '_staff', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;

create trigger whatsapp_settings_touch before update on public.whatsapp_settings
  for each row execute function public.touch_updated_at();
create trigger whatsapp_templates_touch before update on public.whatsapp_templates
  for each row execute function public.touch_updated_at();

-- ---------- confirmação automática ----------
-- Quando um convidado da edição publicada PASSA a confirmado (site, forms, painel, whatsapp),
-- entra na fila a mensagem de confirmação. Import e portaria não disparam.
-- Só enfileira com o envio ligado e o template ativo: nada acumula enquanto está desligado.
create or replace function public.whatsapp_enqueue_confirmation()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_phone text;
begin
  if new.status <> 'confirmado' or new.kind <> 'convidado' or new.source in ('import', 'portaria') then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.status = 'confirmado' then return new; end if;
  if not exists (select 1 from public.editions where id = new.edition_id and status = 'publicada') then return new; end if;
  if not exists (select 1 from public.whatsapp_settings where enabled) then return new; end if;
  if not exists (select 1 from public.whatsapp_templates
                 where edition_id = new.edition_id and kind = 'confirmacao' and active) then return new; end if;

  select regexp_replace(phone_e164, '\D', '', 'g') into v_phone from public.people where id = new.person_id;
  if v_phone is null then return new; end if;

  insert into public.whatsapp_outbox (edition_id, rsvp_id, to_phone, kind)
  values (new.edition_id, new.id, v_phone, 'confirmacao')
  on conflict (rsvp_id, kind) do nothing;
  return new;
end $$;
revoke all on function public.whatsapp_enqueue_confirmation from public, anon, authenticated;

create trigger rsvps_whatsapp_confirmation
  after insert or update of status on public.rsvps
  for each row execute function public.whatsapp_enqueue_confirmation();

-- ---------- pedido de inclusão pelo bot ----------
-- Acha/cria a pessoa pelo WhatsApp (sem duplicar) e grava o rsvp como AGUARDANDO.
-- Se já está confirmada, não rebaixa e não abre pedido.
create or replace function public.request_rsvp_whatsapp(
  p_edition_id uuid,
  p_full_name  text,
  p_phone      text,
  p_company    text default null,
  p_job_title  text default null,
  p_instagram  text default null,
  p_invited_by text default null,
  p_consent    boolean default false
)
returns table (request_id text, rsvp_id uuid, person_id uuid, already_confirmed boolean)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare
  v_phone  text := public.normalize_phone(p_phone);
  v_name   text := public.normalize_name(p_full_name);
  v_person uuid;
  v_rsvp   uuid;
  v_status public.rsvp_status;
  v_code   text;
begin
  if length(v_name) < 3 then raise exception 'invalid_name'; end if;
  if v_phone is null then raise exception 'invalid_phone'; end if;
  if not coalesce(p_consent, false) then raise exception 'consent_required'; end if;
  if not exists (select 1 from public.editions where id = p_edition_id) then raise exception 'edition_not_found'; end if;

  -- pessoa existente mantém o nome que já temos (ninguém renomeia outra pessoa pelo bot)
  insert into public.people as pe (full_name, phone_e164, instagram, company, job_title)
  values (v_name, v_phone, public.normalize_instagram(p_instagram),
          nullif(btrim(p_company), ''), nullif(btrim(p_job_title), ''))
  on conflict (phone_e164) do update set
    instagram  = coalesce(pe.instagram, excluded.instagram),
    company    = coalesce(pe.company, excluded.company),
    job_title  = coalesce(pe.job_title, excluded.job_title),
    updated_at = now()
  returning pe.id into v_person;

  select r.id, r.status into v_rsvp, v_status from public.rsvps r
  where r.edition_id = p_edition_id and r.person_id = v_person;

  if v_status = 'confirmado' then
    return query select null::text, v_rsvp, v_person, true;
    return;
  end if;

  insert into public.rsvps as r (edition_id, person_id, status, kind, invited_by, consent_at, source)
  values (p_edition_id, v_person, 'aguardando', 'convidado', nullif(btrim(p_invited_by), ''), now(), 'whatsapp')
  on conflict on constraint rsvps_edition_id_person_id_key do update set
    status     = 'aguardando',
    invited_by = coalesce(excluded.invited_by, r.invited_by),
    consent_at = now(),
    updated_at = now()
  returning r.id into v_rsvp;

  -- reaproveita o pedido aberto da mesma pessoa, se houver
  select w.id into v_code from public.whatsapp_requests w
  where w.person_id = v_person and w.edition_id = p_edition_id and w.status = 'aberto';
  if v_code is null then
    loop
      v_code := (select string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', 1 + floor(random() * 32)::int, 1), '')
                 from generate_series(1, 5));
      exit when not exists (select 1 from public.whatsapp_requests where id = v_code);
    end loop;
    insert into public.whatsapp_requests (id, person_id, edition_id, rsvp_id, data)
    values (v_code, v_person, p_edition_id, v_rsvp, jsonb_build_object(
      'full_name', v_name, 'phone', v_phone, 'company', p_company, 'job_title', p_job_title,
      'instagram', p_instagram, 'invited_by', p_invited_by));
  end if;

  return query select v_code, v_rsvp, v_person, false;
end $$;
revoke all on function public.request_rsvp_whatsapp from public, anon, authenticated;
grant execute on function public.request_rsvp_whatsapp to service_role;

-- ---------- templates padrão para edições novas ----------
-- Horários relativos à data da edição (horário de Florianópolis); todos começam inativos.
create or replace function public.whatsapp_default_templates(p_edition_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  d   date;
  rod text := E'\n\nPara não receber mais mensagens, responda SAIR.';
begin
  select (starts_at at time zone 'America/Sao_Paulo')::date into d from public.editions where id = p_edition_id;
  if d is null then return; end if;
  insert into public.whatsapp_templates (edition_id, kind, send_at, body) values
  (p_edition_id, 'confirmacao', null,
   E'Oi, {nome}! 🎉 Sua presença está confirmada na *Super Quarta – {edicao}*!\n\n📅 {data}, a partir das {hora}\n📍 {local}\n\nSeu link oficial, com programação e todas as informações:\n👉 {site}\n\n🚗 Waze: {waze}\n🗺️ Maps: {maps}\n\nEsta edição tem o patrocínio do *{patrocinador}* 💙\nQualquer dúvida, é só me chamar aqui. Esperamos você!'),
  (p_edition_id, 'lembrete_2d', ((d - 2) + time '10:00') at time zone 'America/Sao_Paulo',
   E'{nome}, faltam 2 dias para a Super Quarta! 🔥\n\n📅 {data}, a partir das {hora}\n🎤 Palestra: {palestrante}\n📍 {local}\n\nTudo no link: {site}\nOferecimento *{patrocinador}* 💙' || rod),
  (p_edition_id, 'vespera', ((d - 1) + time '18:00') at time zone 'America/Sao_Paulo',
   E'{nome}, amanhã é dia de Super Quarta! ☀️\n\n{programacao}\n\n⚠️ A entrada é só com nome na lista, então chegue com seu nome completo na ponta da língua.\n📍 Waze: {waze}\n\nPatrocínio *{patrocinador}* 💙 Até amanhã!' || rod),
  (p_edition_id, 'dia_evento', (d + time '08:00') at time zone 'America/Sao_Paulo',
   E'Bom dia, {nome}! ☀️ *Chegou o dia da Super Quarta!*\n\n{programacao}\n\n📍 Waze: {waze}\nℹ️ Informações: {site}\n\nUm oferecimento *{patrocinador}* 💙 Até já!' || rod),
  (p_edition_id, 'pos_evento', (d + time '20:00') at time zone 'America/Sao_Paulo',
   E'{nome}, muito obrigado pela presença na Super Quarta! 💙\n\nFoi demais ter você com a gente. Obrigado ao *{patrocinador}*, que tornou esta edição possível. A gente avisa você da próxima! 🚀' || rod),
  (p_edition_id, 'pos_ausente', (d + time '20:00') at time zone 'America/Sao_Paulo',
   E'{nome}, sentimos sua falta hoje na Super Quarta! 😅\nA gente avisa você antes da próxima. Um abraço do *{patrocinador}* e de toda a equipe Floripa Mil Grau 💙' || rod)
  on conflict (edition_id, kind) do nothing;
end $$;
revoke all on function public.whatsapp_default_templates from public, anon, authenticated;
grant execute on function public.whatsapp_default_templates to service_role;

create or replace function public.whatsapp_templates_on_new_edition()
returns trigger language plpgsql security definer set search_path = public as $$
begin perform public.whatsapp_default_templates(new.id); return new; end $$;
revoke all on function public.whatsapp_templates_on_new_edition from public, anon, authenticated;
create trigger editions_whatsapp_templates after insert on public.editions
  for each row execute function public.whatsapp_templates_on_new_edition();

-- ---------- textos da #03 (todos inativos) ----------
-- Sem lembrete de 2 dias: a data já passou. {site}, {waze}, {maps} e {nome} são preenchidos no envio.
insert into public.whatsapp_templates (edition_id, kind, send_at, body)
select e.id, v.kind::public.wa_template_kind, v.send_at, v.body
from public.editions e,
(values
 ('confirmacao', null::timestamptz,
  E'Oi, {nome}! 🎉 Sua presença está confirmada na *Super Quarta – Edição de Verão*!\n\n📅 Quarta, 09/12, a partir das 11h\n📍 Mansão Mirante da Lagoa – Estrada Sertão do Assopro, 1011 (acesso pela rua lateral)\n\nSeu link oficial, com programação e todas as informações:\n👉 {site}\n\n🚗 Waze: {waze}\n🗺️ Maps: {maps}\n\nEsta edição tem o patrocínio do *Grupo Emanoel* 💙\nQualquer dúvida, é só me chamar aqui. Esperamos você!'),
 ('vespera', timestamptz '2026-12-08 18:00-03',
  E'{nome}, amanhã é dia de Super Quarta! ☀️\n\n🕚 11h – Credenciamento + almoço de negócios\n🎤 13h30 – Palestra com Eduardo Koerich\n🎶 18h – After na piscina com DJ Anão\n\n⚠️ A entrada é só com nome na lista, então chegue com seu nome completo na ponta da língua.\n📍 Acesso pela rua lateral. Waze: {waze}\n\nPatrocínio *Grupo Emanoel* 💙 Até amanhã!\n\nPara não receber mais mensagens, responda SAIR.'),
 ('dia_evento', timestamptz '2026-12-09 08:00-03',
  E'Bom dia, {nome}! ☀️ *Chegou o dia da Super Quarta!*\n\n🕚 11h – Credenciamento + almoço de negócios\n🎤 13h30 – Palestra com Eduardo Koerich\n🎶 18h – Networking e after na piscina com DJ Anão\n\n📍 Waze: {waze}\nℹ️ Informações: {site}\n\nUm oferecimento *Grupo Emanoel* 💙 Até já!\n\nPara não receber mais mensagens, responda SAIR.'),
 ('pos_evento', timestamptz '2026-12-09 20:00-03',
  E'{nome}, muito obrigado pela presença na Super Quarta! 💙\n\nFoi demais ter você com a gente. Obrigado ao *Grupo Emanoel*, que tornou esta edição possível, e ao apoio da Trattoria Carbone e da Humma Eventos.\n\nA próxima está prevista para quarta, 13/01. A gente avisa você! 🚀\n\nPara não receber mais mensagens, responda SAIR.'),
 ('pos_ausente', timestamptz '2026-12-09 20:00-03',
  E'{nome}, sentimos sua falta hoje na Super Quarta! 😅\nA próxima está prevista para quarta, 13/01, e a gente avisa você antes. Um abraço do *Grupo Emanoel* e de toda a equipe Floripa Mil Grau 💙\n\nPara não receber mais mensagens, responda SAIR.')
) as v(kind, send_at, body)
where e.number = 3
on conflict (edition_id, kind) do nothing;
