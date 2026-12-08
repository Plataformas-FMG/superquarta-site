-- Perfil "só visualização": staff.role = 'leitura' vê tudo no painel, mas não altera nada.
-- Leitura continua com is_staff(); escrita passa a exigir is_staff_editor().

create or replace function public.is_staff_editor()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.staff
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      and role <> 'leitura'
  )
$$;
grant execute on function public.is_staff_editor() to authenticated;

do $$
declare t text;
begin
  foreach t in array array[
    'people','rsvps','sponsors','costs',
    'whatsapp_conversations','whatsapp_messages','whatsapp_opt_out','whatsapp_outbox',
    'whatsapp_requests','whatsapp_settings','whatsapp_team','whatsapp_templates'
  ] loop
    execute format('drop policy if exists %I on public.%I', t || '_staff', t);
    execute format('create policy %I on public.%I for select using (public.is_staff())', t || '_staff_read', t);
    execute format('create policy %I on public.%I for insert with check (public.is_staff_editor())', t || '_staff_insert', t);
    execute format('create policy %I on public.%I for update using (public.is_staff_editor()) with check (public.is_staff_editor())', t || '_staff_update', t);
    execute format('create policy %I on public.%I for delete using (public.is_staff_editor())', t || '_staff_delete', t);
  end loop;
end $$;

-- edições: leitura pública já existe (editions_public_read); escrita só editor
drop policy if exists editions_staff_write on public.editions;
create policy editions_staff_insert on public.editions for insert with check (public.is_staff_editor());
create policy editions_staff_update on public.editions for update using (public.is_staff_editor()) with check (public.is_staff_editor());
create policy editions_staff_delete on public.editions for delete using (public.is_staff_editor());
