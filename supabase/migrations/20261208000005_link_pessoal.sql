-- Link pessoal de cada inscrição: /c/<access_token>
-- Código aleatório de 16 caracteres (impossível de adivinhar). Só o servidor lê (service role);
-- a equipe vê pelo painel (RLS rsvps_staff já cobre).
alter table public.rsvps
  add column if not exists access_token text unique
  default substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);

update public.rsvps
  set access_token = substr(replace(gen_random_uuid()::text, '-', ''), 1, 16)
  where access_token is null;

alter table public.rsvps alter column access_token set not null;
