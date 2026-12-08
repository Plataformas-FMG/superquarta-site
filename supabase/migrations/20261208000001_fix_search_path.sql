-- Fixa o search_path das funções auxiliares (aviso de segurança do Supabase)
alter function public.normalize_phone(text)     set search_path = '';
alter function public.normalize_name(text)      set search_path = '';
alter function public.normalize_instagram(text) set search_path = '';
alter function public.search_key(text)          set search_path = '';
alter function public.touch_updated_at()        set search_path = '';
