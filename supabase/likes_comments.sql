alter table public.profiles
  add column display_name text check (char_length(display_name) between 2 and 40);

create table public.likes (
  post_id uuid not null references public.posts on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles on delete cascade,
  primary key (post_id, user_id)
);

create table public.comments (
  id          uuid primary key default gen_random_uuid(),
  post_id     uuid not null references public.posts on delete cascade,
  user_id     uuid not null default auth.uid() references public.profiles on delete cascade,
  author_name text not null,
  body        text not null check (char_length(trim(body)) between 1 and 500),
  created_at  timestamptz not null default now()
);
create index on public.comments (post_id, created_at);

create function public.can_comment() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and tier in ('owner', 'coowner', 'admin', 'user')
  )
$$;

create function public.set_display_name(new_name text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_comment() then raise exception 'Not allowed'; end if;
  if new_name ~* '(icfc|imam|admin|owner)' then
    raise exception 'Please choose a different name';
  end if;
  update public.profiles set display_name = trim(new_name) where id = auth.uid();
end $$;

-- The database fills in the name and slows down spam
create function public.prepare_comment() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  select display_name into new.author_name from public.profiles where id = new.user_id;
  if new.author_name is null then raise exception 'Set your name first'; end if;
  if (select count(*) from public.comments
      where user_id = new.user_id and created_at > now() - interval '1 minute') >= 5 then
    raise exception 'Please wait a minute before commenting again';
  end if;
  return new;
end $$;

create trigger before_comment before insert on public.comments
for each row execute function public.prepare_comment();

-- Public counts, without revealing who liked what
create function public.post_stats(ids uuid[])
returns table (post_id uuid, like_count bigint, comment_count bigint, liked boolean)
language sql stable security definer set search_path = '' as $$
  select p.id,
    (select count(*) from public.likes l where l.post_id = p.id),
    (select count(*) from public.comments c where c.post_id = p.id),
    exists (select 1 from public.likes l where l.post_id = p.id and l.user_id = auth.uid())
  from public.posts p where p.id = any(ids)
$$;

alter table public.likes    enable row level security;
alter table public.comments enable row level security;

revoke all on public.likes, public.comments from anon, authenticated;
grant select, delete on public.likes, public.comments to authenticated;
grant insert (post_id) on public.likes to authenticated;
grant insert (post_id, body) on public.comments to authenticated;

revoke execute on function public.can_comment() from public, anon;
revoke execute on function public.set_display_name(text) from public, anon;
grant execute on function public.can_comment() to authenticated;
grant execute on function public.set_display_name(text) to authenticated;
grant execute on function public.post_stats(uuid[]) to anon, authenticated;

create policy "see own likes" on public.likes for select to authenticated
  using (user_id = auth.uid());
create policy "like" on public.likes for insert to authenticated
  with check (user_id = auth.uid());
create policy "unlike" on public.likes for delete to authenticated
  using (user_id = auth.uid());

create policy "signed in read comments" on public.comments for select to authenticated
  using (true);
create policy "members comment" on public.comments for insert to authenticated
  with check (user_id = auth.uid() and public.can_comment());
create policy "delete own or staff" on public.comments for delete to authenticated
  using (user_id = auth.uid() or public.staff_tier() is not null);