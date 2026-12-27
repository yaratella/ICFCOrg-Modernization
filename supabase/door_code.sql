-- Entrance door code. Run once in the Supabase SQL editor, after schema.sql.
-- The code lives only in the database. Never put it in a file in this repo.
create table public.door_code (
  id         boolean primary key default true check (id), -- one row only
  code       text not null check (code ~ '^[0-9*#]{3,12}$'),
  updated_at timestamptz not null default now()
);

alter table public.door_code enable row level security;
revoke all on public.door_code from anon, authenticated;
grant select, insert, update on public.door_code to authenticated;

-- Approved members ('user'), plus staff who have passed two-factor. Never guests.
create function public.can_see_door() returns boolean
language sql stable security definer set search_path = '' as $$
  select public.staff_tier() is not null
    or exists (select 1 from public.profiles where id = auth.uid() and tier = 'user')
$$;
revoke execute on function public.can_see_door() from public, anon;
grant execute on function public.can_see_door() to authenticated;

create policy "members read code" on public.door_code for select to authenticated
  using (public.can_see_door());
create policy "staff add code" on public.door_code for insert to authenticated
  with check (public.staff_tier() is not null);
create policy "staff change code" on public.door_code for update to authenticated
  using (public.staff_tier() is not null) with check (public.staff_tier() is not null);