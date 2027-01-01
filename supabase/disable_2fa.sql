-- TEMPORARY: staff powers work with just a password. Run in the Supabase SQL editor.
create or replace function public.staff_tier() returns public.app_tier
language sql stable security definer set search_path = '' as $$
  select tier from public.profiles
  where id = auth.uid()
    and tier in ('owner', 'coowner', 'admin')
$$;
