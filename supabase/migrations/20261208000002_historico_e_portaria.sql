alter table public.people add column if not exists email text;
alter table public.rsvps add column if not exists authorized_by text;
alter table public.costs add column if not exists paid_amount numeric(12,2);
comment on column public.rsvps.authorized_by is 'Quem da equipe autorizou a entrada de quem não estava na lista';
