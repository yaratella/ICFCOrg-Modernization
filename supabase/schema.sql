create type public.app_tier as enum ('owner', 'coowner', 'admin', 'user', 'guest');
create type public.audience as enum ('all', 'men', 'women', 'kids', 'men_women');

create table public.profiles (
  id         uuid primary key references auth.users on delete cascade,
  email      text not null,
  tier       public.app_tier not null default 'guest',
  created_at timestamptz not null default now()
);

create table public.posts (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid default auth.uid() references public.profiles on delete set null,
  title      text not null check (char_length(title) between 1 and 120),
  body       text not null check (char_length(body) between 1 and 2000),
  category   public.audience not null default 'all',
  starts_at  timestamptz,
  place      text check (char_length(place) <= 120),
  pinned     boolean not null default false,
  images     jsonb not null default '[]'
             check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 4),
  created_at timestamptz not null default now()
);

create table public.audit_log (
  id       bigint generated always as identity primary key,
  actor    uuid not null,
  target   uuid not null,
  old_tier public.app_tier not null,
  new_tier public.app_tier not null,
  at       timestamptz not null default now()
);

-- Every new account is a guest. Nothing sent by the browser can change that.
create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email);
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

-- Staff powers only work after two-factor login (aal2)
create function public.staff_tier() returns public.app_tier
language sql stable security definer set search_path = '' as $$
  select tier from public.profiles
  where id = auth.uid()
    and tier in ('owner', 'coowner', 'admin')
    and auth.jwt() ->> 'aal' = 'aal2'
$$;

-- The only way the website can change a tier
create function public.set_tier(target uuid, new_tier public.app_tier) returns void
language plpgsql security definer set search_path = '' as $$
declare
  actor_tier public.app_tier;
  old        public.app_tier;
begin
  perform pg_advisory_xact_lock(hashtext('set_tier'));
  actor_tier := public.staff_tier();
  if actor_tier is null then raise exception 'Not allowed'; end if;
  if target = auth.uid() then raise exception 'You cannot change your own tier'; end if;

  select tier into old from public.profiles where id = target for update;
  if old is null then raise exception 'User not found'; end if;

  if actor_tier = 'coowner'
     and (old in ('owner', 'coowner') or new_tier in ('owner', 'coowner')) then
    raise exception 'Not allowed';
  end if;
  if actor_tier = 'admin'
     and (old not in ('user', 'guest') or new_tier not in ('user', 'guest')) then
    raise exception 'Not allowed';
  end if;

  update public.profiles set tier = new_tier where id = target;
  insert into public.audit_log (actor, target, old_tier, new_tier)
  values (auth.uid(), target, old, new_tier);
end $$;

create function public.keep_last_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.tier = 'owner'
     and (select count(*) from public.profiles where tier = 'owner') <= 1 then
    raise exception 'The last owner cannot be removed';
  end if;
  return old;
end $$;

create trigger protect_owner before delete on public.profiles
for each row execute function public.keep_last_owner();

-- Permissions
alter table public.profiles  enable row level security;
alter table public.posts     enable row level security;
alter table public.audit_log enable row level security;

revoke all on public.profiles, public.posts, public.audit_log from anon, authenticated;
grant select on public.posts to anon, authenticated;
grant insert, update, delete on public.posts to authenticated;
grant select on public.profiles, public.audit_log to authenticated;

revoke execute on function public.staff_tier() from public, anon;
revoke execute on function public.set_tier(uuid, public.app_tier) from public, anon;
grant execute on function public.staff_tier() to authenticated;
grant execute on function public.set_tier(uuid, public.app_tier) to authenticated;

create policy "see self or staff sees all" on public.profiles for select to authenticated
  using (id = auth.uid() or public.staff_tier() is not null);

create policy "public reads posts" on public.posts for select using (true);
create policy "staff add posts" on public.posts for insert to authenticated
  with check (public.staff_tier() is not null and author_id = auth.uid());
create policy "staff edit posts" on public.posts for update to authenticated
  using (public.staff_tier() is not null) with check (public.staff_tier() is not null);
create policy "staff delete posts" on public.posts for delete to authenticated
  using (public.staff_tier() is not null);

create policy "staff read audit log" on public.audit_log for select to authenticated
  using (public.staff_tier() is not null);

-- Image storage: public to view, staff only to change
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('post-images', 'post-images', true, 5242880, array['image/jpeg']);

create policy "staff upload images" on storage.objects for insert to authenticated
  with check (bucket_id = 'post-images' and public.staff_tier() is not null);
create policy "staff see images" on storage.objects for select to authenticated
  using (bucket_id = 'post-images' and public.staff_tier() is not null);
create policy "staff delete images" on storage.objects for delete to authenticated
  using (bucket_id = 'post-images' and public.staff_tier() is not null);