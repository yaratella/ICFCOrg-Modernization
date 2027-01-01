-- Run ONCE in the Supabase SQL editor, after schema.sql, likes_comments.sql and door_code.sql.
--
-- Roles after this file:
--   guest   read only (the default for every new account)
--   user    like, comment, RSVP
--   admin   post and edit events; move people between guest, user and admin
--   coowner same as admin
--   owner   same as admin
--   Only the primary owner (email below) can add or remove co-owners and owners.
begin;

-- ---------- Primary owner ----------
create function public.primary_owner_email() returns text
language sql immutable set search_path = '' as $$ select 'zriganyaraa@gmail.com' $$;

create function public.is_primary_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from auth.users
    where id = auth.uid()
      and lower(email) = public.primary_owner_email()
      and email_confirmed_at is not null
  )
$$;

-- Becomes owner only once the email address is proven (confirmation link clicked)
create function public.claim_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if lower(new.email) = public.primary_owner_email() and new.email_confirmed_at is not null then
    update public.profiles set tier = 'owner' where id = new.id;
  end if;
  return new;
end $$;

-- Runs after on_auth_user_created (triggers fire in name order)
create trigger on_auth_user_owner
after insert or update of email, email_confirmed_at on auth.users
for each row execute function public.claim_owner();

-- If the account already exists
update public.profiles p set tier = 'owner'
from auth.users u
where u.id = p.id and lower(u.email) = public.primary_owner_email()
  and u.email_confirmed_at is not null;

-- ---------- Who may change which role ----------
create or replace function public.set_tier(target uuid, new_tier public.app_tier) returns void
language plpgsql security definer set search_path = '' as $$
declare
  old public.app_tier;
begin
  perform pg_advisory_xact_lock(hashtext('set_tier'));
  if public.staff_tier() is null then raise exception 'Not allowed'; end if;
  if target = auth.uid() then raise exception 'You cannot change your own role'; end if;
  if new_tier is null then raise exception 'Choose a role'; end if;

  select tier into old from public.profiles where id = target for update;
  if old is null then raise exception 'User not found'; end if;

  if (old in ('owner', 'coowner') or new_tier in ('owner', 'coowner'))
     and not public.is_primary_owner() then
    raise exception 'Only the primary owner can change owners and co-owners';
  end if;

  update public.profiles set tier = new_tier where id = target;
  insert into public.audit_log (actor, target, old_tier, new_tier)
  values (auth.uid(), target, old, new_tier);
end $$;

-- ---------- Guests are read only ----------
create function public.is_member() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and tier in ('owner', 'coowner', 'admin', 'user')
  )
$$;
revoke execute on function public.is_member() from public, anon;
grant execute on function public.is_member() to authenticated;

delete from public.likes l using public.profiles p
where p.id = l.user_id and p.tier = 'guest';

drop policy "like" on public.likes;
create policy "members like" on public.likes for insert to authenticated
  with check (user_id = auth.uid() and public.is_member());
drop policy "unlike" on public.likes;
create policy "members unlike" on public.likes for delete to authenticated
  using (user_id = auth.uid() and public.is_member());
drop policy "delete own or staff" on public.comments;
create policy "delete own or staff" on public.comments for delete to authenticated
  using ((user_id = auth.uid() and public.is_member()) or public.staff_tier() is not null);

-- ---------- Events: a type, and bigger photo albums ----------
alter table public.posts
  add column kind text not null default 'community'
    check (kind in ('community', 'education', 'youth', 'sisters', 'religious', 'fundraiser', 'sports'));
alter table public.posts drop constraint posts_images_check;
alter table public.posts add constraint posts_images_check
  check (jsonb_typeof(images) = 'array' and jsonb_array_length(images) <= 10);

-- ---------- "I'm going" ----------
create table public.rsvps (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  primary key (post_id, user_id)
);
alter table public.rsvps enable row level security;
revoke all on public.rsvps from anon, authenticated;
grant select, delete on public.rsvps to authenticated;
grant insert (post_id) on public.rsvps to authenticated;
create policy "see own or staff" on public.rsvps for select to authenticated
  using (user_id = auth.uid() or public.staff_tier() is not null);
create policy "members rsvp" on public.rsvps for insert to authenticated
  with check (user_id = auth.uid() and public.is_member()
    and exists (select 1 from public.posts where id = post_id and starts_at > now()));
create policy "members cancel" on public.rsvps for delete to authenticated
  using (user_id = auth.uid() and public.is_member());

drop function public.post_stats(uuid[]);
create function public.post_stats(ids uuid[])
returns table (post_id uuid, like_count bigint, comment_count bigint, liked boolean,
               rsvp_count bigint, going boolean)
language sql stable security definer set search_path = '' as $$
  select p.id,
    (select count(*) from public.likes l where l.post_id = p.id),
    (select count(*) from public.comments c where c.post_id = p.id),
    exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid()),
    (select count(*) from public.rsvps r where r.post_id = p.id),
    exists (select 1 from public.rsvps r where r.post_id = p.id and r.user_id = auth.uid())
  from public.posts p where p.id = any(ids)
$$;
grant execute on function public.post_stats(uuid[]) to anon, authenticated;

commit;
