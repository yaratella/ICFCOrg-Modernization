-- Run in the Supabase SQL editor. Safe to run more than once.

-- 1. Create the missing profile row for any account that has none
insert into public.profiles (id, email)
select id, email from auth.users where email is not null
on conflict (id) do nothing;

-- 2. Make the confirmed primary owner an owner
update public.profiles p set tier = 'owner'
from auth.users u
where u.id = p.id
  and lower(u.email) = 'zriganyaraa@gmail.com'
  and u.email_confirmed_at is not null;

-- 3. Check the result (one row per account)
select u.email, p.tier, u.email_confirmed_at is not null as email_confirmed,
  exists (select 1 from information_schema.columns
          where table_schema = 'public' and table_name = 'posts'
            and column_name = 'kind') as upgrade_was_run
from auth.users u left join public.profiles p on p.id = u.id;
