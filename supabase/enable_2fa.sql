-- Turns the two-factor requirement back on.
create or replace function public.staff_tier() returns public.app_tier
language sql stable security definer set search_path = '' as $$
  select tier from public.profiles
  where id = auth.uid()
    and tier in ('owner', 'coowner', 'admin')
    and auth.jwt() ->> 'aal' = 'aal2'
$$;
