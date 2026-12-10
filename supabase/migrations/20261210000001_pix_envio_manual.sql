-- Chave Pix usada no Envio manual (só entra na mensagem quando o vendedor insere {pix}).
-- O valor é gravado direto no banco, fora do código. Leitura: equipe (RLS de whatsapp_settings).
alter table public.whatsapp_settings
  add column if not exists pix_key  text,
  add column if not exists pix_name text;
