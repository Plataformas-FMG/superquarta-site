-- =====================================================================
-- Super Quarta — relógio do WhatsApp
-- A cada minuto o Supabase chama POST /api/whatsapp/cron do site (pg_cron + pg_net).
-- Não depende do plano da Vercel.
--
-- ANTES de aplicar, crie o segredo no Vault (SQL Editor do Supabase, uma vez só),
-- com o MESMO valor da variável CRON_SECRET da Vercel:
--   select vault.create_secret('<valor do CRON_SECRET>', 'whatsapp_cron_secret');
-- =====================================================================

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'whatsapp-cron',
  '* * * * *',
  $$
  select net.http_post(
    url     := 'https://superquarta.floripamilgrau.com/api/whatsapp/cron',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'whatsapp_cron_secret')
    ),
    body    := '{}'::jsonb,
    timeout_milliseconds := 55000
  );
  $$
);

-- Para pausar o relógio:   select cron.unschedule('whatsapp-cron');
-- Ver as últimas execuções: select * from cron.job_run_details order by start_time desc limit 20;
