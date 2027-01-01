-- Each person's name and settings. One row for each person, so user_id is also the primary key.
create table public.profiles (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  name text,
  time_zone text,
  minutes_per_page double precision,
  evening_reminder boolean not null default true,
  quiet_start text not null default '22:00',
  quiet_end text not null default '07:00',
  celebrate_ranks boolean not null default true
);

-- Lock the table. Nobody gets in without a rule.
alter table public.profiles enable row level security;

-- Signed-in people may use the table.
grant select, insert, update, delete on public.profiles to authenticated;

-- But only for their own row.
create policy "People manage their own profile"
on public.profiles
for all
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);
